import { describe, expect, it } from "vitest";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { InMemoryFertilizerRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import { InMemoryFertilizerPriceRepository } from "../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import { InMemoryFertilizerCompositionRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { createFertilizerReferenceChecker } from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
import { ApplicationError } from "../shared/application-error";
import { deleteFertilizerUseCase } from "../fertilizers/delete-fertilizer";
import { FertilizerApplicationErrorCode } from "../fertilizers/fertilizer-errors";
import {
  FertilizerPriceApplicationErrorCode,
  listFertilizerPricesUseCase,
  registerFertilizerPriceUseCase,
  resolveVigenteFertilizerPriceUseCase,
  type FertilizerPriceUseCaseContext,
} from "./index";

function sequentialUuid(start = 1): () => string {
  let next = start;
  return () => {
    const hex = next.toString(16).padStart(12, "0");
    next += 1;
    return `00000000-0000-4000-8000-${hex}`;
  };
}

function sequentialClock(startIso = "2026-12-07T12:00:00.000Z"): () => Date {
  let current = Date.parse(startIso);
  return () => {
    const date = new Date(current);
    current += 1000;
    return date;
  };
}

function wiredContext(): FertilizerPriceUseCaseContext & {
  fertilizerRepo: InMemoryFertilizerRepository;
  priceRepo: InMemoryFertilizerPriceRepository;
} {
  const compositionRepository = new InMemoryFertilizerCompositionRepository();
  const priceRepo = new InMemoryFertilizerPriceRepository();
  const fertilizerRepo = new InMemoryFertilizerRepository({
    referenceChecker: createFertilizerReferenceChecker(
      compositionRepository,
      { hasPlanningUsage: () => false },
      priceRepo,
    ),
  });
  return {
    fertilizerRepo,
    priceRepo,
    fertilizerRepository: fertilizerRepo,
    priceRepository: priceRepo,
    domain: { createId: sequentialUuid(), now: sequentialClock() },
  };
}

describe("fertilizer price use cases", () => {
  it("appends price records and lists history newest effective date first", async () => {
    const context = wiredContext();
    const fertilizer = createTestFertilizer({ name: "MAP" }, context.domain);
    await context.fertilizerRepo.insert(fertilizer);

    await registerFertilizerPriceUseCase(
      {
        fertilizerId: fertilizer.id,
        monetaryAmount: 50,
        currencyCode: "BRL",
        packageContent: 1,
        packageContentUnit: "L",
        effectiveDate: "2026-01-01",
      },
      context,
    );
    await registerFertilizerPriceUseCase(
      {
        fertilizerId: fertilizer.id,
        monetaryAmount: 60,
        currencyCode: "BRL",
        packageContent: 1,
        packageContentUnit: "L",
        effectiveDate: "2026-06-01",
      },
      context,
    );

    const history = await listFertilizerPricesUseCase(fertilizer.id, context);
    expect(history).toHaveLength(2);
    expect(history[0]?.monetaryAmount).toBe(60);
  });

  it("resolves vigente price or explicit absence", async () => {
    const context = wiredContext();
    const fertilizer = createTestFertilizer({ name: "MAP" }, context.domain);
    await context.fertilizerRepo.insert(fertilizer);

    const absent = await resolveVigenteFertilizerPriceUseCase(
      { fertilizerId: fertilizer.id, civilDate: "2026-12-07" },
      context,
    );
    expect(absent).toEqual({ status: "ABSENT" });

    await registerFertilizerPriceUseCase(
      {
        fertilizerId: fertilizer.id,
        monetaryAmount: 50,
        currencyCode: "BRL",
        packageContent: 1,
        packageContentUnit: "L",
        effectiveDate: "2026-12-07",
      },
      context,
    );

    const present = await resolveVigenteFertilizerPriceUseCase(
      { fertilizerId: fertilizer.id, civilDate: "2026-12-07" },
      context,
    );
    expect(present.status).toBe("PRESENT");
    if (present.status === "PRESENT") {
      expect(present.price.monetaryAmount).toBe(50);
    }
  });

  it("blocks fertilizer delete when price records exist", async () => {
    const context = wiredContext();
    const compositionRepository = new InMemoryFertilizerCompositionRepository();
    const fertilizer = createTestFertilizer({ name: "MAP" }, context.domain);
    await context.fertilizerRepo.insert(fertilizer);
    await registerFertilizerPriceUseCase(
      {
        fertilizerId: fertilizer.id,
        monetaryAmount: 50,
        currencyCode: "BRL",
        packageContent: 1,
        packageContentUnit: "L",
        effectiveDate: "2026-12-07",
      },
      context,
    );

    await expect(
      deleteFertilizerUseCase(fertilizer.id, {
        repository: context.fertilizerRepo,
        domain: context.domain,
        compositionRepository,
        priceRepository: context.priceRepo,
      }),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerApplicationErrorCode.IN_USE,
        "This fertilizer is in use and cannot be deleted.",
      ),
    );
    expect(await context.fertilizerRepo.findById(fertilizer.id)).toBeDefined();
  });

  it("rejects price registration for missing fertilizer", async () => {
    const context = wiredContext();
    await expect(
      registerFertilizerPriceUseCase(
        {
          fertilizerId: "00000000-0000-4000-8000-000000000099",
          monetaryAmount: 50,
          currencyCode: "BRL",
          packageContent: 1,
          packageContentUnit: "L",
          effectiveDate: "2026-12-07",
        },
        context,
      ),
    ).rejects.toMatchObject({ code: FertilizerPriceApplicationErrorCode.FERTILIZER_NOT_FOUND });
    await expect(
      registerFertilizerPriceUseCase(
        {
          fertilizerId: "00000000-0000-4000-8000-000000000099",
          monetaryAmount: 50,
          currencyCode: "BRL",
          packageContent: 1,
          packageContentUnit: "L",
          effectiveDate: "2026-12-07",
        },
        context,
      ),
    ).rejects.toBeInstanceOf(ApplicationError);
  });
});