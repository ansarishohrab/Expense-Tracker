import React from 'react';
import {
  Utensils,
  ShoppingCart,
  ShoppingBag,
  Zap,
  Car,
  Film,
  HeartPulse,
  GraduationCap,
  TrendingUp,
  Sparkles,
  Briefcase,
  Tag,
} from 'lucide-react';

interface CategoryBadgeProps {
  category: string;
}

export function getCategoryMeta(category: string) {
  const norm = (category || '').toLowerCase();

  if (norm.includes('food') || norm.includes('dining') || norm.includes('restaurant') || norm.includes('cafe')) {
    return {
      icon: Utensils,
      bg: 'bg-amber-50',
      text: 'text-amber-700',
      border: 'border-amber-200',
      label: category,
    };
  }
  if (norm.includes('grocer') || norm.includes('supermarket') || norm.includes('kirana')) {
    return {
      icon: ShoppingCart,
      bg: 'bg-emerald-50',
      text: 'text-emerald-700',
      border: 'border-emerald-200',
      label: category,
    };
  }
  if (norm.includes('shop') || norm.includes('cloth') || norm.includes('ecommerce') || norm.includes('amazon') || norm.includes('flipkart')) {
    return {
      icon: ShoppingBag,
      bg: 'bg-purple-50',
      text: 'text-purple-700',
      border: 'border-purple-200',
      label: category,
    };
  }
  if (norm.includes('bill') || norm.includes('util') || norm.includes('elect') || norm.includes('water') || norm.includes('wifi') || norm.includes('recharge')) {
    return {
      icon: Zap,
      bg: 'bg-blue-50',
      text: 'text-blue-700',
      border: 'border-blue-200',
      label: category,
    };
  }
  if (norm.includes('travel') || norm.includes('transport') || norm.includes('fuel') || norm.includes('petrol') || norm.includes('cab') || norm.includes('uber') || norm.includes('ola') || norm.includes('metro')) {
    return {
      icon: Car,
      bg: 'bg-sky-50',
      text: 'text-sky-700',
      border: 'border-sky-200',
      label: category,
    };
  }
  if (norm.includes('entertain') || norm.includes('movie') || norm.includes('netflix') || norm.includes('game')) {
    return {
      icon: Film,
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      border: 'border-rose-200',
      label: category,
    };
  }
  if (norm.includes('health') || norm.includes('medic') || norm.includes('doctor') || norm.includes('pharma')) {
    return {
      icon: HeartPulse,
      bg: 'bg-red-50',
      text: 'text-red-700',
      border: 'border-red-200',
      label: category,
    };
  }
  if (norm.includes('edu') || norm.includes('course') || norm.includes('book') || norm.includes('tuition')) {
    return {
      icon: GraduationCap,
      bg: 'bg-indigo-50',
      text: 'text-indigo-700',
      border: 'border-indigo-200',
      label: category,
    };
  }
  if (norm.includes('invest') || norm.includes('sip') || norm.includes('stock') || norm.includes('mutual') || norm.includes('gold')) {
    return {
      icon: TrendingUp,
      bg: 'bg-teal-50',
      text: 'text-teal-700',
      border: 'border-teal-200',
      label: category,
    };
  }
  if (norm.includes('work') || norm.includes('office') || norm.includes('software') || norm.includes('stationery')) {
    return {
      icon: Briefcase,
      bg: 'bg-slate-100',
      text: 'text-slate-700',
      border: 'border-slate-200',
      label: category,
    };
  }
  if (norm.includes('personal') || norm.includes('salon') || norm.includes('gym')) {
    return {
      icon: Sparkles,
      bg: 'bg-pink-50',
      text: 'text-pink-700',
      border: 'border-pink-200',
      label: category,
    };
  }

  return {
    icon: Tag,
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
    label: category || 'General',
  };
}

export const CategoryBadge: React.FC<CategoryBadgeProps> = ({ category }) => {
  const meta = getCategoryMeta(category);
  const Icon = meta.icon;

  return (
    <span
      id={`cat-badge-${category.replace(/\s+/g, '-').toLowerCase()}`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${meta.bg} ${meta.text} ${meta.border} transition-colors`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate max-w-[130px]">{meta.label}</span>
    </span>
  );
};
