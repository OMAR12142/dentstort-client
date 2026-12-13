import { Package, Users, FlaskConical, Coffee } from 'lucide-react';

export const EXPENSE_CATEGORIES = ['Material', 'Salaries', 'Lab', 'Other'];

export const EXPENSE_CATEGORY_CONFIG = {
  Material: {
    icon: Package,
    color: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/25',
    badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
  },
  Salaries: {
    icon: Users,
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/25',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  Lab: {
    icon: FlaskConical,
    color: 'text-purple-600 dark:text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/25',
    badge: 'bg-purple-500/10 text-purple-700 dark:text-purple-300',
  },
  Other: {
    icon: Coffee,
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/25',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
};
