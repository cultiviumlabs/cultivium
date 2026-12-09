import {
  createFertilizerComposition,
  updateFertilizerComposition,
  type FertilizerComposition,
} from "../../domain/fertilizer-compositions/fertilizer-composition";
import type { FertilizerCompositionDependencies } from "../../domain/fertilizer-compositions/fertilizer-composition";
import type { ConcentrationBase } from "../../domain/fertilizer-compositions/concentration-base";
import type { ChemicalForm } from "../../domain/fertilizer-compositions/chemical-form";
import {
  fertilizerNamesMatch,
  completeFertilizerRegistration,
  updateFertilizer,
  type Fertilizer,
  type UpdateFertilizerInput,
} from "../../domain/fertilizers/fertilizer";
import type { FertilizerDependencies } from "../../domain/fertilizers/fertilizer";
import { FertilizerCompositionApplicationErrorCode } from "../fertilizer-compositions/fertilizer-composition-errors";
import type { FertilizerCompositionRepository } from "../fertilizer-compositions/fertilizer-composition-repository";
import type { NutrientRepository } from "../nutrients/nutrient-repository";
import { ApplicationError } from "../shared/application-error";
import { FertilizerApplicationErrorCode } from "./fertilizer-errors";
import type {
  FertilizerCompositionSyncMutation,
  FertilizerRegistrationRepository,
} from "./fertilizer-registration-repository";
import type { FertilizerRepository } from "./fertilizer-repository";

export type FertilizerCompositionDeclarationInput = {
  readonly id?: string;
  readonly nutrientId: string;
  readonly declaredValue: number;
  readonly concentrationBase: ConcentrationBase | string;
  readonly chemicalForm: ChemicalForm | string;
};

export type UpdateFertilizerWithCompositionsInput = UpdateFertilizerInput & {
  readonly compositions: readonly FertilizerCompositionDeclarationInput[];
};

export type UpdateFertilizerWithCompositionsResult = {
  readonly fertilizer: Fertilizer;
  readonly compositions: readonly FertilizerComposition[];
};

export type UpdateFertilizerWithCompositionsContext = {
  readonly fertilizerRepository: FertilizerRepository;
  readonly compositionRepository: FertilizerCompositionRepository;
  readonly nutrientRepository: NutrientRepository;
  readonly registration: FertilizerRegistrationRepository;
  readonly fertilizerDomain: Partial<FertilizerDependencies>;
  readonly compositionDomain: Partial<FertilizerCompositionDependencies>;
};

export async function updateFertilizerWithCompositionsUseCase(
  id: string,
  input: UpdateFertilizerWithCompositionsInput,
  context: UpdateFertilizerWithCompositionsContext,
): Promise<UpdateFertilizerWithCompositionsResult> {
  const current = await context.fertilizerRepository.findById(id);
  if (current === undefined) {
    throw new ApplicationError(
      FertilizerApplicationErrorCode.NOT_FOUND,
      "Fertilizer was not found.",
    );
  }

  if (input.name !== undefined) {
    const listed = await context.fertilizerRepository.list();
    const duplicate = listed.find(
      (item) => item.id !== id && fertilizerNamesMatch(item.name, input.name!),
    );
    if (duplicate !== undefined) {
      throw new ApplicationError(
        FertilizerApplicationErrorCode.NAME_DUPLICATE,
        "A fertilizer with this name already exists.",
      );
    }
  }

  const { compositions: compositionDeclarations, ...fertilizerPatch } = input;
  const updatedFertilizer =
    current.physicalPropertiesStatus === "NEEDS_REGISTRATION"
      ? completeFertilizerRegistration(
          current,
          {
            name: fertilizerPatch.name ?? current.name,
            description: fertilizerPatch.description ?? current.description ?? null,
            physicalState: fertilizerPatch.physicalState ?? current.physicalState,
            packageQuantityValue: fertilizerPatch.packageQuantityValue!,
            packageQuantityUnit: fertilizerPatch.packageQuantityUnit,
            netWeightGrams: fertilizerPatch.netWeightGrams!,
            waterSolubilityGramsPerLiterAt20C:
              fertilizerPatch.waterSolubilityGramsPerLiterAt20C,
            aqueousSolutionPhOnePercent: fertilizerPatch.aqueousSolutionPhOnePercent,
            aqueousSolutionConductivityMicrosiemensPerCm:
              fertilizerPatch.aqueousSolutionConductivityMicrosiemensPerCm,
          },
          context.fertilizerDomain,
        )
      : updateFertilizer(current, fertilizerPatch, context.fertilizerDomain);

  const originalCompositions = await context.compositionRepository.findByFertilizerId(id);
  const mutations = await buildCompositionSyncMutations(
    id,
    originalCompositions,
    compositionDeclarations,
    context,
  );

  const fertilizerChanged = updatedFertilizer !== current;
  const compositionChanged =
    mutations.add.length > 0 || mutations.update.length > 0 || mutations.remove.length > 0;

  if (!fertilizerChanged && !compositionChanged) {
    return { fertilizer: current, compositions: originalCompositions };
  }

  await context.registration.syncUpdate(updatedFertilizer, current, mutations);

  const compositions = await context.compositionRepository.findByFertilizerId(id);
  return { fertilizer: updatedFertilizer, compositions };
}

async function buildCompositionSyncMutations(
  fertilizerId: string,
  originalCompositions: readonly FertilizerComposition[],
  declarations: readonly FertilizerCompositionDeclarationInput[],
  context: Pick<
    UpdateFertilizerWithCompositionsContext,
    "nutrientRepository" | "compositionDomain"
  >,
): Promise<FertilizerCompositionSyncMutation> {
  const originalById = new Map(originalCompositions.map((item) => [item.id, item]));
  const seenNutrientIds = new Set<string>();
  const toAdd: FertilizerComposition[] = [];
  const toUpdate: FertilizerComposition[] = [];
  const toRemove: string[] = [];
  const accountedOriginalIds = new Set<string>();

  for (const declaration of declarations) {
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

    if (declaration.id === undefined) {
      if (nutrient.isArchived) {
        throw new ApplicationError(
          FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED,
          "Archived nutrients cannot be used in new composition declarations.",
        );
      }
      toAdd.push(
        createFertilizerComposition(
          {
            fertilizerId,
            nutrientId: declaration.nutrientId,
            nutrientSymbol: nutrient.symbol,
            declaredValue: declaration.declaredValue,
            concentrationBase: declaration.concentrationBase,
            chemicalForm: declaration.chemicalForm,
          },
          context.compositionDomain,
        ),
      );
      continue;
    }

    const existing = originalById.get(declaration.id);
    if (existing === undefined) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.NOT_FOUND,
        "Composition declaration was not found.",
      );
    }
    accountedOriginalIds.add(existing.id);

    if (existing.nutrientId !== declaration.nutrientId) {
      if (nutrient.isArchived) {
        throw new ApplicationError(
          FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED,
          "Archived nutrients cannot be used in new composition declarations.",
        );
      }
      toRemove.push(existing.id);
      toAdd.push(
        createFertilizerComposition(
          {
            fertilizerId,
            nutrientId: declaration.nutrientId,
            nutrientSymbol: nutrient.symbol,
            declaredValue: declaration.declaredValue,
            concentrationBase: declaration.concentrationBase,
            chemicalForm: declaration.chemicalForm,
          },
          context.compositionDomain,
        ),
      );
      continue;
    }

    const updated = updateFertilizerComposition(existing, {
      declaredValue: declaration.declaredValue,
      concentrationBase: declaration.concentrationBase,
      chemicalForm: declaration.chemicalForm,
      nutrientSymbol: nutrient.symbol,
    });

    if (updated !== existing) {
      toUpdate.push(updated);
    }
  }

  for (const original of originalCompositions) {
    if (!accountedOriginalIds.has(original.id)) {
      toRemove.push(original.id);
    }
  }

  return { add: toAdd, update: toUpdate, remove: toRemove };
}