/**
 * portfolioTheme.js — Unified visual theme & color-token system for DentStory Public Portfolios
 * and Public Case Detail pages. Ensures full Light/Dark Mode parity and cohesive accents across
 * Navbar, Hero, Sidebar, Filter Pills, Case Cards, Contact Card, Before/After Slider, Footer, and Case Detail.
 */

export const PORTFOLIO_STYLES = [
  'classic',
  'surgical-filmstrip',
  'radiograph-split',
  'clinical-signature',
];

/**
 * Returns unified design tokens for the active `showcaseStyle` and `isDark` state.
 */
export function getPortfolioTheme(showcaseStyle = 'classic', isDark = false) {
  switch (showcaseStyle) {
    // ───────────────────────────────────────────────────────────────
    // 1. Surgical Filmstrip — Cinema Editorial (Light & Dark Parity)
    // ───────────────────────────────────────────────────────────────
    case 'surgical-filmstrip':
      if (isDark) {
        return {
          id: 'surgical-filmstrip',
          isDarkSurface: true,
          pageBg: 'bg-[#0B0D10] text-[#F8FAFC]',
          navbarBg: 'bg-[#0B0D10]/90 backdrop-blur-xl border-b border-white/10 text-[#F8FAFC]',
          navbarIconBtn:
            'bg-[#13161C] border border-white/10 text-[#94A3B8] hover:text-[#F8FAFC] hover:border-white/30',
          footerBg: 'bg-[#0B0D10] border-t border-white/10 text-[#94A3B8]',
          footerHeading: 'text-[#F8FAFC]',
          footerLink: 'text-[#94A3B8] hover:text-[#F8FAFC]',
          heroBg: 'bg-[#0B0D10] border-b border-white/10 text-[#F8FAFC]',
          heroGradient: 'bg-gradient-to-t from-[#0B0D10] via-[#0B0D10]/85 to-[#0B0D10]/70',
          cardBg: 'bg-[#13161C] border border-white/10 text-[#F8FAFC]',
          cardHover: 'hover:border-white/30',
          elevatedBg: 'bg-[#0B0D10] border border-white/10 text-[#F8FAFC]',
          mediaBg: 'bg-[#080A0D]',
          hairlineBorder: 'border-white/10',
          dividerColor: 'bg-white/25',
          sprocketBarBg: 'bg-black/60 border-white/10',
          sprocketHoleBg: 'bg-[#13161C] border border-white/15',
          textPrimary: 'text-[#F8FAFC]',
          textSecondary: 'text-[#CBD5E1]',
          textMuted: 'text-[#94A3B8]',
          accentText: 'text-[#F8FAFC]',
          accentBg: 'bg-[#F8FAFC]',
          accentLine: 'bg-white/30',
          accentBadge: 'bg-white/10 text-[#F8FAFC] border border-white/20',
          accentSolidBadge: 'bg-[#F8FAFC] text-[#0B0D10] border border-[#F8FAFC]',
          featuredBadge: 'bg-[#F8FAFC] text-[#0B0D10]',
          primaryBtn:
            'bg-[#F8FAFC] hover:bg-slate-200 text-[#0B0D10] border border-[#F8FAFC] shadow-sm shadow-black/40',
          secondaryBtn:
            'bg-[#13161C] hover:bg-white/10 text-[#F8FAFC] border border-white/15 hover:border-white/35',
          whatsappBtn:
            'bg-[#13161C] hover:bg-white/10 text-[#F8FAFC] border border-white/15 hover:border-white/35',
          whatsappIconClass: 'text-emerald-400',
          contactIconColor: 'text-[#94A3B8]',
          iconBox: 'bg-white/5 border border-white/15 text-[#F8FAFC]',
          chip: 'bg-[#0B0D10] text-[#CBD5E1] border border-white/10 hover:border-white/30 hover:text-[#F8FAFC]',
          filterActive:
            'bg-[#F8FAFC] text-[#0B0D10] border-[#F8FAFC] shadow-sm shadow-black/30',
          filterInactive:
            'bg-[#13161C] text-[#94A3B8] border-white/10 hover:border-white/30 hover:text-[#F8FAFC]',
          avatarRing: 'ring-2 ring-white/25 bg-[#13161C]',
          cardLinkHover: 'group-hover:text-white',
        };
      }
      return {
        id: 'surgical-filmstrip',
        isDarkSurface: false,
        pageBg: 'bg-[#F4F4F5] text-[#09090B]',
        navbarBg: 'bg-[#FFFFFF]/90 backdrop-blur-xl border-b border-zinc-200 text-[#09090B]',
        navbarIconBtn:
          'bg-[#F4F4F5] border border-zinc-200 text-zinc-600 hover:text-[#09090B] hover:border-zinc-400',
        footerBg: 'bg-[#FFFFFF] border-t border-zinc-200 text-zinc-600',
        footerHeading: 'text-[#09090B]',
        footerLink: 'text-zinc-600 hover:text-[#09090B]',
        heroBg: 'bg-[#FFFFFF] border-b border-zinc-200 text-[#09090B]',
        heroGradient: 'bg-gradient-to-t from-[#FFFFFF] via-[#FFFFFF]/90 to-[#F4F4F5]/75',
        cardBg: 'bg-[#FFFFFF] border border-zinc-200 text-[#09090B]',
        cardHover: 'hover:border-zinc-400',
        elevatedBg: 'bg-[#F4F4F5] border border-zinc-200 text-[#09090B]',
        mediaBg: 'bg-zinc-100',
        hairlineBorder: 'border-zinc-200',
        dividerColor: 'bg-zinc-300',
        sprocketBarBg: 'bg-zinc-900/5 border-zinc-200',
        sprocketHoleBg: 'bg-zinc-300/80 border border-zinc-400/60',
        textPrimary: 'text-[#09090B]',
        textSecondary: 'text-zinc-700',
        textMuted: 'text-zinc-500',
        accentText: 'text-[#18181B]',
        accentBg: 'bg-[#18181B]',
        accentLine: 'bg-zinc-400',
        accentBadge: 'bg-zinc-100 text-[#18181B] border border-zinc-300',
        accentSolidBadge: 'bg-[#18181B] text-white border border-[#18181B]',
        featuredBadge: 'bg-[#18181B] text-white',
        primaryBtn:
          'bg-[#18181B] hover:bg-zinc-800 text-white border border-[#18181B] shadow-sm shadow-zinc-900/15',
        secondaryBtn:
          'bg-[#FFFFFF] hover:bg-zinc-100 text-[#09090B] border border-zinc-200 hover:border-zinc-400',
        whatsappBtn:
          'bg-[#FFFFFF] hover:bg-zinc-100 text-[#09090B] border border-zinc-200 hover:border-zinc-400',
        whatsappIconClass: 'text-emerald-600',
        contactIconColor: 'text-zinc-700',
        iconBox: 'bg-zinc-100 border border-zinc-200 text-[#18181B]',
        chip: 'bg-[#F4F4F5] text-[#18181B] border border-zinc-200 hover:border-zinc-400',
        filterActive:
          'bg-[#18181B] text-white border-[#18181B] shadow-sm shadow-zinc-900/15',
        filterInactive:
          'bg-[#FFFFFF] text-zinc-600 border-zinc-200 hover:border-zinc-400 hover:text-[#09090B]',
        avatarRing: 'ring-2 ring-zinc-300 bg-[#F4F4F5]',
        cardLinkHover: 'group-hover:text-zinc-600',
      };

    // ───────────────────────────────────────────────────────────────
    // 2. Radiograph Split — Carbon Black & Deep Burnt Orange (Light & Dark Parity)
    // ───────────────────────────────────────────────────────────────
    case 'radiograph-split':
      if (isDark) {
        return {
          id: 'radiograph-split',
          isDarkSurface: true,
          pageBg: 'bg-[#09090B] text-[#FAFAFA]',
          navbarBg: 'bg-[#09090B]/90 backdrop-blur-xl border-b border-[#27272A] text-[#FAFAFA]',
          navbarIconBtn:
            'bg-[#121215] border border-[#27272A] text-[#A1A1AA] hover:text-[#FB923C] hover:border-[#EA580C]/50',
          footerBg: 'bg-[#09090B] border-t border-[#27272A] text-[#A1A1AA]',
          footerHeading: 'text-[#FAFAFA]',
          footerLink: 'text-[#A1A1AA] hover:text-[#FB923C]',
          heroBg: 'bg-[#121215] border border-[#27272A] text-[#FAFAFA]',
          cardBg: 'bg-[#121215] border border-[#27272A] text-[#FAFAFA]',
          cardHover: 'hover:border-[#EA580C]/60',
          elevatedBg: 'bg-[#18181B] border border-[#27272A] text-[#FAFAFA]',
          mediaBg: 'bg-[#09090B]',
          hairlineBorder: 'border-[#27272A]',
          dividerColor: 'bg-[#EA580C]/45',
          textPrimary: 'text-[#FAFAFA]',
          textSecondary: 'text-[#E4E4E7]',
          textMuted: 'text-[#A1A1AA]',
          accentText: 'text-[#FB923C]',
          accentBg: 'bg-[#EA580C]',
          accentLine: 'bg-[#EA580C]/60',
          accentBadge: 'bg-[#EA580C]/15 text-[#FB923C] border border-[#EA580C]/35',
          accentSolidBadge: 'bg-[#EA580C] text-white border border-[#EA580C]',
          featuredBadge: 'bg-[#EA580C] text-white',
          primaryBtn:
            'bg-[#EA580C] hover:bg-[#C2410C] text-white border border-[#EA580C] shadow-sm shadow-black/40',
          secondaryBtn:
            'bg-[#18181B] hover:bg-[#EA580C]/15 text-[#FAFAFA] border border-[#27272A] hover:border-[#EA580C]/50 hover:text-[#FB923C]',
          whatsappBtn:
            'bg-[#EA580C] hover:bg-[#C2410C] text-white border border-[#EA580C] shadow-sm shadow-black/40',
          whatsappIconClass: 'text-white',
          contactIconColor: 'text-[#FB923C]',
          iconBox: 'bg-[#EA580C]/15 border border-[#EA580C]/35 text-[#FB923C]',
          chip: 'bg-[#18181B] text-[#FAFAFA] border border-[#27272A] hover:border-[#EA580C]/50 hover:text-[#FB923C]',
          filterActive:
            'bg-[#EA580C] text-white border-[#EA580C] shadow-sm shadow-black/30',
          filterInactive:
            'bg-[#121215] text-[#A1A1AA] border-[#27272A] hover:border-[#EA580C]/50 hover:text-[#FB923C]',
          avatarRing: 'ring-2 ring-[#EA580C]/45 bg-[#18181B]',
          cardLinkHover: 'group-hover:text-[#FB923C]',
          cardStripeBg: 'bg-[#18181B] border-e border-[#27272A]',
          cardStripeText: 'text-[#FB923C]',
          cardDividerLine: 'bg-[#EA580C]/60',
          diagnosticBarBg: 'bg-[#18181B] border-b border-[#27272A] text-[#FAFAFA]',
          diagnosticBannerPill: 'bg-[#18181B]/95 border border-[#EA580C]/45 text-[#FAFAFA]',
        };
      }
      return {
        id: 'radiograph-split',
        isDarkSurface: false,
        pageBg: 'bg-[#F8F7F4] text-[#18181B]',
        navbarBg: 'bg-[#FFFFFF]/90 backdrop-blur-xl border-b border-[#E4E4E7] text-[#18181B]',
        navbarIconBtn:
          'bg-[#F8F7F4] border border-[#E4E4E7] text-[#52525B] hover:text-[#C2410C] hover:border-[#EA580C]/50',
        footerBg: 'bg-[#FFFFFF] border-t border-[#E4E4E7] text-[#52525B]',
        footerHeading: 'text-[#18181B]',
        footerLink: 'text-[#52525B] hover:text-[#C2410C]',
        heroBg: 'bg-[#FFFFFF] border border-[#E4E4E7] text-[#18181B]',
        cardBg: 'bg-[#FFFFFF] border border-[#E4E4E7] text-[#18181B]',
        cardHover: 'hover:border-[#EA580C]/60',
        elevatedBg: 'bg-[#141417] border border-[#27272A] text-[#FAFAFA]',
        mediaBg: 'bg-[#F4F4F5]',
        hairlineBorder: 'border-[#E4E4E7]',
        dividerColor: 'bg-[#EA580C]/35',
        textPrimary: 'text-[#18181B]',
        textSecondary: 'text-[#3F3F46]',
        textMuted: 'text-[#52525B]',
        accentText: 'text-[#C2410C]',
        accentBg: 'bg-[#EA580C]',
        accentLine: 'bg-[#EA580C]/60',
        accentBadge: 'bg-[#EA580C]/10 text-[#C2410C] border border-[#EA580C]/25',
        accentSolidBadge: 'bg-[#EA580C] text-white border border-[#EA580C]',
        featuredBadge: 'bg-[#EA580C] text-white',
        primaryBtn:
          'bg-[#EA580C] hover:bg-[#C2410C] text-white border border-[#EA580C] shadow-sm shadow-[#EA580C]/20',
        secondaryBtn:
          'bg-[#FFFFFF] hover:bg-[#EA580C]/5 text-[#18181B] border border-[#E4E4E7] hover:border-[#EA580C]/50 hover:text-[#C2410C]',
        whatsappBtn:
          'bg-[#EA580C] hover:bg-[#C2410C] text-white border border-[#EA580C] shadow-sm shadow-[#EA580C]/20',
        whatsappIconClass: 'text-white',
        contactIconColor: 'text-[#C2410C]',
        iconBox: 'bg-[#EA580C]/10 border border-[#EA580C]/25 text-[#C2410C]',
        chip: 'bg-[#F8F7F4] text-[#18181B] border border-[#E4E4E7] hover:border-[#EA580C]/50 hover:text-[#C2410C]',
        filterActive:
          'bg-[#EA580C] text-white border-[#EA580C] shadow-sm shadow-[#EA580C]/20',
        filterInactive:
          'bg-[#FFFFFF] text-[#52525B] border-[#E4E4E7] hover:border-[#EA580C]/50 hover:text-[#C2410C]',
        avatarRing: 'ring-2 ring-[#EA580C]/35 bg-[#F8F7F4]',
        cardLinkHover: 'group-hover:text-[#C2410C]',
        cardStripeBg: 'bg-[#141417] border-e border-[#27272A]',
        cardStripeText: 'text-[#FB923C]',
        cardDividerLine: 'bg-[#EA580C]/60',
        diagnosticBarBg: 'bg-[#141417] border-b border-[#27272A] text-[#FAFAFA]',
        diagnosticBannerPill: 'bg-[#141417]/95 border border-[#EA580C]/50 text-[#FAFAFA]',
      };

    // ───────────────────────────────────────────────────────────────
    // 3. Clinical Signature — Royal Editorial (Light & Dark Parity)
    // ───────────────────────────────────────────────────────────────
    case 'clinical-signature':
      return {
        id: 'clinical-signature',
        isDarkSurface: isDark,
        pageBg: isDark ? 'bg-[#090E1A] text-[#F8FAFC]' : 'bg-[#F8FAFC] text-[#0F172A]',
        navbarBg: isDark
          ? 'bg-[#090E1A]/90 backdrop-blur-xl border-b border-blue-900/40 text-[#F8FAFC]'
          : 'bg-[#FFFFFF]/90 backdrop-blur-xl border-b border-slate-200 text-[#0F172A]',
        navbarIconBtn: isDark
          ? 'bg-[#111827] border border-blue-900/40 text-slate-300 hover:text-[#3B82F6] hover:border-[#3B82F6]/50'
          : 'bg-[#F8FAFC] border border-slate-200 text-slate-600 hover:text-[#2563EB] hover:border-[#2563EB]/50',
        footerBg: isDark
          ? 'bg-[#090E1A] border-t border-blue-900/40 text-slate-400'
          : 'bg-[#FFFFFF] border-t border-slate-200 text-slate-600',
        footerHeading: isDark ? 'text-[#F8FAFC]' : 'text-[#0F172A]',
        footerLink: isDark
          ? 'text-slate-400 hover:text-[#3B82F6]'
          : 'text-slate-600 hover:text-[#2563EB]',
        heroBg: isDark
          ? 'bg-gradient-to-b from-blue-950/50 via-[#0F172A] to-[#090E1A] border-b border-blue-900/40 text-[#F8FAFC]'
          : 'bg-gradient-to-b from-blue-50/80 via-white to-[#F8FAFC] border-b border-slate-200 text-[#0F172A]',
        cardBg: isDark
          ? 'bg-[#111827] border border-blue-900/40 text-[#F8FAFC]'
          : 'bg-[#FFFFFF] border border-slate-200 text-[#0F172A]',
        cardHover: isDark ? 'hover:border-[#3B82F6]/60' : 'hover:border-[#2563EB]/60',
        elevatedBg: isDark
          ? 'bg-[#090E1A] border border-blue-900/40 text-[#F8FAFC]'
          : 'bg-[#F8FAFC] border border-slate-200 text-[#0F172A]',
        mediaBg: isDark ? 'bg-[#070B14]' : 'bg-slate-100',
        hairlineBorder: isDark ? 'border-blue-900/40' : 'border-slate-200',
        dividerColor: isDark ? 'bg-[#3B82F6]/40' : 'bg-[#2563EB]/40',
        textPrimary: isDark ? 'text-[#F8FAFC]' : 'text-[#0F172A]',
        textSecondary: isDark ? 'text-slate-300' : 'text-slate-700',
        textMuted: isDark ? 'text-slate-400' : 'text-slate-500',
        accentText: isDark ? 'text-[#3B82F6]' : 'text-[#2563EB]',
        accentBg: isDark ? 'bg-[#3B82F6]' : 'bg-[#2563EB]',
        accentLine: isDark ? 'bg-[#3B82F6]/50' : 'bg-[#2563EB]/50',
        accentBadge: isDark
          ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
          : 'bg-blue-50 text-[#2563EB] border border-blue-200',
        accentSolidBadge: isDark
          ? 'bg-[#3B82F6] text-white border border-[#3B82F6]'
          : 'bg-[#2563EB] text-white border border-[#2563EB]',
        featuredBadge: isDark ? 'bg-[#3B82F6] text-white' : 'bg-[#2563EB] text-white',
        primaryBtn: isDark
          ? 'bg-[#3B82F6] hover:bg-[#2563EB] text-white border border-[#3B82F6] shadow-sm shadow-blue-500/20'
          : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white border border-[#2563EB] shadow-sm shadow-blue-600/20',
        secondaryBtn: isDark
          ? 'bg-[#090E1A] hover:bg-[#16223B] text-[#F8FAFC] border border-blue-900/40 hover:border-[#3B82F6]'
          : 'bg-[#FFFFFF] hover:bg-blue-50/50 text-[#0F172A] border border-slate-200 hover:border-[#2563EB] hover:text-[#2563EB]',
        whatsappBtn: isDark
          ? 'bg-[#3B82F6] hover:bg-[#2563EB] text-white border border-[#3B82F6] shadow-sm shadow-blue-500/20'
          : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white border border-[#2563EB] shadow-sm shadow-blue-600/20',
        whatsappIconClass: 'text-white',
        contactIconColor: isDark ? 'text-[#3B82F6]' : 'text-[#2563EB]',
        iconBox: isDark
          ? 'bg-blue-500/15 border border-blue-500/30 text-[#3B82F6]'
          : 'bg-blue-50 border border-blue-200 text-[#2563EB]',
        chip: isDark
          ? 'bg-[#090E1A] text-slate-200 border border-blue-900/40 hover:border-[#3B82F6] hover:text-blue-300'
          : 'bg-[#F8FAFC] text-[#0F172A] border border-slate-200 hover:border-[#2563EB] hover:text-[#2563EB]',
        filterActive: isDark
          ? 'bg-[#3B82F6] text-white border-[#3B82F6] shadow-sm shadow-blue-500/20'
          : 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm shadow-blue-600/20',
        filterInactive: isDark
          ? 'bg-[#111827] text-slate-300 border-blue-900/40 hover:border-[#3B82F6] hover:text-blue-300'
          : 'bg-[#FFFFFF] text-slate-700 border-slate-200 hover:border-[#2563EB] hover:text-[#2563EB]',
        avatarRing: isDark
          ? 'ring-4 ring-blue-500/25 bg-[#090E1A]'
          : 'ring-4 ring-blue-100 bg-[#FFFFFF]',
        cardLinkHover: isDark ? 'group-hover:text-[#3B82F6]' : 'group-hover:text-[#2563EB]',
      };

    // ───────────────────────────────────────────────────────────────
    // 4. Clinical Classic (Default) — DaisyUI Semantic Parity
    // ───────────────────────────────────────────────────────────────
    case 'classic':
    default:
      return {
        id: 'classic',
        isDarkSurface: isDark,
        pageBg: 'bg-base-100 text-base-content',
        navbarBg: 'bg-base-200/85 backdrop-blur-xl border-b border-neutral-light text-base-content',
        navbarIconBtn:
          'bg-base-100 border border-neutral-light text-base-content/70 hover:text-primary hover:border-primary/40',
        footerBg: 'bg-base-200 border-t border-neutral-light text-base-content',
        footerHeading: 'text-base-content',
        footerLink: 'text-base-content/70 hover:text-primary',
        heroBg: 'bg-base-200 border-b border-neutral-light text-base-content',
        cardBg: 'bg-base-200 border border-neutral-light text-base-content',
        cardHover: 'hover:border-primary/40',
        elevatedBg: 'bg-base-100 border border-neutral-light text-base-content',
        mediaBg: 'bg-base-100',
        hairlineBorder: 'border-neutral-light',
        dividerColor: 'bg-primary/40',
        textPrimary: 'text-base-content',
        textSecondary: 'text-base-content/85',
        textMuted: 'text-base-content/60',
        accentText: 'text-primary',
        accentBg: 'bg-primary',
        accentLine: 'bg-primary/40',
        accentBadge: 'bg-primary/10 text-primary border border-primary/20',
        accentSolidBadge: 'bg-primary text-primary-content border border-primary',
        featuredBadge: 'bg-primary text-primary-content',
        primaryBtn:
          'bg-primary hover:bg-primary/90 text-primary-content border border-primary shadow-sm shadow-primary/20',
        secondaryBtn:
          'bg-base-100 hover:bg-base-100/90 text-base-content border border-neutral-light hover:border-primary/40 hover:text-primary',
        whatsappBtn:
          'bg-[#00b85c] hover:bg-[#009f4f] text-white border-none shadow-sm shadow-success/20',
        whatsappIconClass: 'text-white',
        contactIconColor: 'text-primary',
        iconBox: 'bg-primary/10 border border-primary/20 text-primary',
        chip: 'bg-base-100 text-base-content border border-neutral-light hover:border-primary/40 hover:text-primary',
        filterActive:
          'bg-primary text-primary-content border-primary shadow-sm shadow-primary/20',
        filterInactive:
          'bg-base-200 text-base-content/75 border-neutral-light hover:border-primary/50 hover:text-primary',
        avatarRing: 'ring-4 ring-base-100 bg-base-100',
        cardLinkHover: 'group-hover:text-primary',
      };
  }
}
