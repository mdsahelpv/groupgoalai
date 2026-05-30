import { create } from "zustand";
import type { Goal } from "@/types/api";

interface GoalState {
  goals: Goal[];
  activeFilter: string;
  setGoals: (goals: Goal[]) => void;
  addGoal: (goal: Goal) => void;
  updateGoal: (id: string, updates: Partial<Goal>) => void;
  removeGoal: (id: string) => void;
  setActiveFilter: (filter: string) => void;
}

export const useGoalStore = create<GoalState>((set) => ({
  goals: [],
  activeFilter: "active",
  setGoals: (goals) => set({ goals }),
  addGoal: (goal) => set((s) => ({ goals: [goal, ...s.goals] })),
  updateGoal: (id, updates) => set((s) => ({
    goals: s.goals.map((g) => g.id === id ? { ...g, ...updates } : g),
  })),
  removeGoal: (id) => set((s) => ({ goals: s.goals.filter((g) => g.id !== id) })),
  setActiveFilter: (filter) => set({ activeFilter: filter }),
}));
