import {
  createFertilizerComposition,
  type FertilizerComposition,
} from "../../domain/fertilizer-compositions/fertilizer-composition";
import type { FertilizerCompositionDependencies } from "../../domain/fertilizer-compositions/fertilizer-composition";
import {
  createFertilizer,
  fertilizerNamesMatch,
  type CreateFertilizerInput,
  type Fertilizer,
  type FertilizerDependencies,
} from "../../domain/fertilizers/fertilizer";
import type { ConcentrationBase } from "../../domain/fertilizer-compositions/concentration-base";
import type { ChemicalForm } from "../../domain/fertilizer-compositions/chemical-form";
import { FertilizerCompositionApplicationErrorCode } from "../fertilizer-compositions/fertilizer-composition-errors";
import type { FertilizerCompositionRepository } from "../fertilizer-compositions/fertilizer-composition-repository";
import type { NutrientRepository } from "../nutrients/nutrient-repository";
import { ApplicationError } from "../shared/application-error";
import { FertilizerApplicationErrorCode } from "./fertilizer-errors";
import type { FertilizerRegistrationRepository } from "./fertilizer-registration-repository";
import type { FertilizerRepository } from "./fertilizer-repository";

export type NewFertilizerCompositionDeclarationInput = {
  readonly nutrientId: string;
  readonly declaredValue: number;
  readonly concentrationBase: ConcentrationBase | string;
  readonly chemicalForm: ChemicalForm | string;
};

export type CreateFertilizerWithCompositionsInput = CreateFertilizerInput & {
  readonly compositions?: readonly NewFertilizerCompositionDeclarationInput[];
};

export type CreateFertilizerWithCompositionsResult = {
  readonly fertilizer: Fertilizer;
  readonly compositions: readonly FertilizerComposition[];
};

export type CreateFertilizerWithCompositionsContext = {
  readonly fertilizerRepository: FertilizerRepository;
  readonly compositionRepository: FertilizerCompositionRepository;
  readonly nutrientRepository: NutrientRepository;
  readonly registration: FertilizerRegistrationRepository;
  readonly fertilizerDomain: Partial<FertilizerDependencies>;
  readonly compositionDomain: Partial<FertilizerCompositionDependencies>;
};

export async function createFertilizerWithCompositionsUseCase(
  input: CreateFertilizerWithCompositionsInput,
  context: CreateFertilizerWithCompositionsContext,
): Promise<CreateFertilizerWithCompositionsResult> {
  const listed = await context.fertilizerRepository.list();
  const duplicate = listed.find((item) => fertilizerNamesMatch(item.name, input.name));
  if (duplicate !== undefined) {
    throw new ApplicationError(
      FertilizerApplicationErrorCode.NAME_DUPLICATE,
      "A fertilizer with this name already exists.",
    );
  }

  const fertilizer = createFertilizer(
    {
      name: input.name,
      description: input.description,
      physicalState: input.physicalState,
      packageQuantityValue: input.packageQuantityValue,
      packageQuantityUnit: input.packageQuantityUnit,
      netWeightGrams: input.netWeightGrams,
    },
    context.fertilizerDomain,
  );

  const declarationInputs = input.compositions ?? [];
  const seenNutrientIds = new Set<string>();
  const compositions: FertilizerComposition[] = [];

  for (const declaration of declarationInputs) {
    if (seenNutrientIds.has(declaration.nutrientId)) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT,
        "This fertilizer already has a composition declaration for this nutrient.",
      );
    }
    seenNutrientIds.add(declaration.nutrientId);

    const nutrient = await context.nutrientRepository.findById(declaration.nutrientId);
    if (nutrient === undefined) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.NUTRIENT_NOT_FOUND,
        "Nutrient was not found.",
      );
    }

    if (nutrient.isArchived) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED,
        "Archived nutrients cannot be used in new composition declarations.",
      );
    }

    const existing = await context.compositionRepository.findByFertilizerAndNutrient(
      fertilizer.id,
      declaration.nutrientId,
    );
    if (existing !== undefined) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT,
        "This fertilizer already has a composition declaration for this nutrient.",
      );
    }

    compositions.push(
      createFertilizerComposition(
        {
          fertilizerId: fertilizer.id,
          nutrientId: declaration.nutrientId,
          nutrientSymbol: nutrient.symbol,
          declaredValue: declaration.declaredValue,
          concentrationBase: declaration.concentrationBase,
          chemicalForm: declaration.chemicalForm,
        },
        context.compositionDomain,
      ),
    );
  }

  await context.registration.register(fertilizer, compositions);
  return { fertilizer, compositions };
}