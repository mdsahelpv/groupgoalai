"use client";

import { createContext, useContext, useCallback } from "react";

const translations: Record<string, Record<string, string>> = {
  en: {
    "nav.home": "Home",
    "nav.goals": "Goals",
    "nav.tasks": "Tasks",
    "nav.groups": "Groups",
    "nav.nudges": "Nudges",
    "nav.analytics": "Analytics",
    "nav.settings": "Settings",
    "nav.signOut": "Sign out",
    "goal.create": "Create Goal",
    "goal.noGoals": "No goals yet",
    "goal.createFirst": "Create your first goal",
    "task.myTasks": "My Tasks",
    "task.allCaughtUp": "All caught up!",
    "task.noPending": "No pending tasks",
    "group.add": "Add Group",
    "group.noGroups": "No groups yet",
    "nudge.allCaughtUp": "All caught up",
    "nudge.noPending": "You have no pending nudges right now",
    "common.loading": "Loading...",
    "common.error": "Something went wrong",
    "common.retry": "Retry",
    "common.save": "Save Changes",
    "common.cancel": "Cancel",
    "common.delete": "Delete",
    "common.search": "Search...",
  },
  es: {
    "nav.home": "Inicio",
    "nav.goals": "Metas",
    "nav.tasks": "Tareas",
    "nav.groups": "Grupos",
    "nav.nudges": "Recordatorios",
    "nav.analytics": "Analíticas",
    "nav.settings": "Ajustes",
    "nav.signOut": "Cerrar sesión",
    "goal.create": "Crear Meta",
    "goal.noGoals": "Sin metas aún",
    "goal.createFirst": "Crea tu primera meta",
    "task.myTasks": "Mis Tareas",
    "task.allCaughtUp": "¡Todo al día!",
    "task.noPending": "No hay tareas pendientes",
    "group.add": "Añadir Grupo",
    "group.noGroups": "Sin grupos aún",
    "nudge.allCaughtUp": "Todo al día",
    "nudge.noPending": "No tienes recordatorios pendientes",
    "common.loading": "Cargando...",
    "common.error": "Algo salió mal",
    "common.retry": "Reintentar",
    "common.save": "Guardar Cambios",
    "common.cancel": "Cancelar",
    "common.delete": "Eliminar",
    "common.search": "Buscar...",
  },
};

interface I18nContextType {
  t: (key: string, fallback?: string) => string;
  locale: string;
  setLocale: (locale: string) => void;
}

const I18nContext = createContext<I18nContextType>({
  t: (key, fallback) => fallback || key,
  locale: "en",
  setLocale: () => {},
});

export function useTranslation() {
  return useContext(I18nContext);
}

export function I18nProvider({ children, locale = "en", onLocaleChange }: {
  children: React.ReactNode;
  locale?: string;
  onLocaleChange?: (locale: string) => void;
}) {
  const t = useCallback((key: string, fallback?: string) => {
    return translations[locale]?.[key] || fallback || key;
  }, [locale]);

  const setLocale = useCallback((newLocale: string) => {
    onLocaleChange?.(newLocale);
  }, [onLocaleChange]);

  return (
    <I18nContext.Provider value={{ t, locale, setLocale }}>
      {children}
    </I18nContext.Provider>
  );
}
