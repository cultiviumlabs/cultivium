import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "../layout/AppShell";
import { HomePage } from "../pages/HomePage";
import { EditNutrientPage } from "../pages/EditNutrientPage";
import { NewNutrientPage } from "../pages/NewNutrientPage";
import { FertilizersPage } from "../pages/FertilizersPage";
import { EditFertilizerPage } from "../pages/EditFertilizerPage";
import { NewFertilizerPage } from "../pages/NewFertilizerPage";
import { NutrientsPage } from "../pages/NutrientsPage";
import { NutritionProgramsPage } from "../pages/NutritionProgramsPage";
import { NutritionProgramDetailPage } from "../pages/NutritionProgramDetailPage";
import { NutritionProgramWizardPage } from "../pages/NutritionProgramWizardPage";
import { BackupPage } from "../pages/BackupPage";

export function AppRoutes() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/nutrients/new" element={<NewNutrientPage />} />
        <Route path="/nutrients/:id/edit" element={<EditNutrientPage />} />
        <Route path="/nutrients" element={<NutrientsPage />} />
        <Route path="/fertilizers" element={<FertilizersPage />} />
        <Route path="/fertilizers/new" element={<NewFertilizerPage />} />
        <Route path="/fertilizers/:id/edit" element={<EditFertilizerPage />} />
        <Route path="/programs" element={<NutritionProgramsPage />} />
        <Route path="/programs/wizard" element={<NutritionProgramWizardPage />} />
        <Route path="/programs/:programId" element={<NutritionProgramDetailPage />} />
        <Route path="/backup" element={<BackupPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}