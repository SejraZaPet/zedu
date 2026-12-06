import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Menu, X, LogIn, LogOut, User, BookOpen, GraduationCap, LayoutDashboard, Users, BarChart3, HelpCircle, Layers, FolderOpen, Activity, TrendingUp, Gamepad2, Settings, CalendarDays, Brain, School, Image as ImageIcon, ShoppingBag, UserCheck, BookMarked, ClipboardList, Library, Zap, NotebookPen, Award, Monitor, Trophy, ListChecks, ChevronDown } from "lucide-react";
import logo from "@/assets/bezli-logo.png";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMySchool } from "@/hooks/useMySchool";
import { useAuth } from "@/contexts/AuthContext";
import NotificationBell from "@/components/notifications/NotificationBell";
import { MessagesSquare, Bell } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMyLeague, showLeagueMenu } from "@/hooks/useMyLeague";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import { useSchoolBranding } from "@/hooks/useSchoolBranding";
import { useStaffPermissions } from "@/hooks/useStaffPermissions";
import SchoolViewSwitcher from "@/components/school/SchoolViewSwitcher";
import DemoRoleSwitch from "@/components/demo/DemoRoleSwitch";
import RoleSwitchMenu from "@/components/RoleSwitchMenu";
import { usePracticeAccess } from "@/hooks/usePracticeAccess";
import { practiceToday, showPracticeDiary } from "@/lib/practice-permissions";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  /** Volitelný podtitulek položen pod název (mobilní menu) nebo do tooltipu (desktop). */
  subtitle?: string;
}

interface TeacherExtraNavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  subtitle?: string;
}

interface TeacherMenuGroup {
  title: string;
  items: TeacherExtraNavItem[];
}

/** Skupiny v rozbalovacím "Menu" učitele — logicky sdružené nástroje. */
const TEACHER_MENU_GROUPS: TeacherMenuGroup[] = [
  {
    title: "Předměty a skupiny",
    items: [
      { label: "Moje předměty", href: "/ucitel/predmety", icon: GraduationCap },
      { label: "Skupiny předmětu", href: "/ucitel/skupiny", icon: Users },
      { label: "ŠVP k předmětům", href: "/ucitel/svp", icon: BookMarked },
    ],
  },
  {
    title: "Nástroje pro hodiny",
    items: [
      { label: "Nástroje do hodiny", href: "/ucitel/nastroje", icon: Monitor },
      { label: "Rozvrh", href: "/ucitel/rozvrh", icon: CalendarDays },
      { label: "Úlohy", href: "/ucitel/ulohy", icon: ClipboardList },
      { label: "Rubriky hodnocení", href: "/ucitel/rubriky", icon: ClipboardList },
      { label: "Banka otázek", href: "/ucitel/banka-otazek", icon: Library },
      { label: "BezliStart", href: "/ucitel/bezlistart", icon: Zap },
    ],
  },
  {
    title: "Obsah a knihovna",
    items: [
      { label: "Moje učebnice", href: "/ucitel/ucebnice", icon: BookOpen },
      { label: "Prezentace", href: "/ucitel/prezentace", icon: Monitor },
      { label: "Média", href: "/ucitel/media", icon: ImageIcon },
      { label: "Sdíleno se mnou", href: "/ucitel/sdileno-se-mnou", icon: Layers },
      { label: "Sledovaní tvůrci", href: "/ucitel/sledovani-tvurci", icon: UserCheck },
      { label: "BezliMarket", href: "/bezlimarket", icon: ShoppingBag },
    ],
  },
  {
    title: "Aktivity a výsledky",
    items: [
      { label: "Studio", href: "/ucitel/studio", icon: Gamepad2, subtitle: "aktivity a hry" },
      { label: "Výsledky", href: "/ucitel/vysledky", icon: BarChart3 },
      { label: "Ke kontrole", href: "/ucitel/ke-kontrole", icon: ListChecks },
      { label: "Bezli Akademie", href: "/ucitel/akademie", icon: Award },
    ],
  },
  {
    title: "Škola",
    items: [
      { label: "Rezervace", href: "/ucitel/rezervace", icon: CalendarDays },
      { label: "Porady školy", href: "/ucitel/porady", icon: ClipboardList },
    ],
  },
];

const SCHOOL_ONLY_GROUP = "Škola";


const ACADEMY_BY_ROLE: Record<string, string> = {
  user: "/student/akademie",
  rodic: "/rodic/akademie",
};

/** Položky žáka přesunuté z hlavní lišty do rozbalovacího Menu (odlehčení lišty). */
const STUDENT_EXTRA_ITEMS: TeacherExtraNavItem[] = [
  { label: "Učím se", href: "/student/metody", icon: GraduationCap },
  { label: "Portfolio", href: "/student/portfolio", icon: FolderOpen },
  { label: "Moje knihy", href: "/student/knihy", icon: BookMarked },
  { label: "Můj sešit", href: "/student/sesit", icon: NotebookPen },
  { label: "Tahák", href: "/student/tahaky", icon: ClipboardList },
  { label: "Nápověda", href: "/napoveda", icon: HelpCircle },
];



const SiteHeader = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [studentMoreOpen, setStudentMoreOpen] = useState(false);
  const { isLoggedIn, role: userRole, roles, signOut, user } = useAuth();
  const practice = usePracticeAccess();
  const showPractice = !practice.loading && !practice.error && showPracticeDiary(userRole, practice.access, practice.periods, practiceToday());
  const { status: leagueStatus } = useMyLeague(user?.id, userRole === "user");
  const studentExtraItems: TeacherExtraNavItem[] = showLeagueMenu(leagueStatus)
    ? STUDENT_EXTRA_ITEMS.flatMap((i) => i.href === "/student/metody"
        ? [i, { label: "Liga", href: "/student/zebricek?tab=liga", icon: Trophy }]
        : [i])
    : STUDENT_EXTRA_ITEMS;
  const unreadMessages = useUnreadMessages();
  const isMobile = useIsMobile();
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const { isStaff } = useStaffPermissions();
  const { branding } = useSchoolBranding();
  const { hasSchool } = useMySchool();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      setStudentMoreOpen(false);
      return;
    }

    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [menuOpen]);

  const canAccessAdmin = userRole === "admin" || userRole === "teacher";

  // Skupina "Škola" (porady, školní agenda) patří jen učitelům pod licencí školy.
  const teacherMenuGroups = TEACHER_MENU_GROUPS.map<TeacherMenuGroup>(group => group.title === "Aktivity a výsledky" && showPractice ? { ...group, items: [...group.items, { label: "Kontrola deníku praxe", href: "/ucitel/digitalni-denik", icon: ClipboardList }] } : group).filter(
    (g) => g.title !== SCHOOL_ONLY_GROUP || hasSchool,
  );
  const teacherExtraItems: TeacherExtraNavItem[] = teacherMenuGroups.flatMap((g) => g.items);

  const getNavItems = (): NavItem[] => {
    if (userRole === "admin") {
      return [
        { label: "Přehled", href: "/admin", icon: LayoutDashboard },
        { label: "Uživatelé", href: "/admin?tab=users", icon: Users },
        // Admin, který je zároveň školním adminem, se dostane do administrace školy přímo.
        ...(roles.includes("school_admin")
          ? [{ label: "Správa školy", href: "/skola", icon: School }]
          : []),
        { label: "Třídy", href: "/ucitel/tridy", icon: FolderOpen },
        { label: "Nápověda", href: "/napoveda", icon: HelpCircle },
      ];
    }
    if (userRole === "school_admin") {
      return [
        { label: "Správa školy", href: "/skola", icon: School },
        { label: "Třídy", href: "/ucitel/tridy", icon: FolderOpen },
        { label: "Nápověda", href: "/napoveda", icon: HelpCircle },
      ];
    }
    // Interní zaměstnanec má přednost před pedagogickou rolí — patří do administrace.
    if (isLoggedIn && isStaff) {
      return [
        { label: "Můj panel", href: "/admin", icon: LayoutDashboard },
        { label: "Profil", href: "/profil", icon: User },
        { label: "Nápověda", href: "/napoveda", icon: HelpCircle },
      ];
    }
    if (userRole === "teacher" || userRole === "lektor") {
      return [
        { label: "Přehled", href: "/ucitel", icon: LayoutDashboard },
        { label: "Výuka", href: "/ucitel/predmety", icon: GraduationCap },
        { label: "Kalendář", href: "/ucitel/kalendar", icon: CalendarDays },
        { label: "Třídy", href: "/ucitel/tridy", icon: FolderOpen },
        { label: "Můj sešit", href: "/ucitel/sesit", icon: NotebookPen },
        { label: "Nástroje", href: "/ucitel/nastroje", icon: Monitor },
        { label: "Nápověda", href: "/napoveda", icon: HelpCircle },
      ];
    }
    if (userRole === "rodic") {
      return [
        { label: "Přehled", href: "/rodic", icon: LayoutDashboard },
        { label: "Profil", href: "/profil", icon: User },
        { label: "Nápověda", href: "/napoveda", icon: HelpCircle },
      ];
    }
    if (isLoggedIn) {
      return [
        { label: "Přehled", href: "/student", icon: LayoutDashboard },
        { label: "Moje úkoly", href: "/student/ulohy", icon: ClipboardList },
        { label: "Moje učebnice", href: "/student/ucebnice", icon: BookOpen },
        { label: "Rozvrh", href: "/student/rozvrh", icon: CalendarDays },
        { label: "Připojit se do hry", href: "/hra/pripojit", icon: Gamepad2 },
      ];
    }
    return [
      { label: "Učebnice", href: "/ucebnice", icon: BookOpen },
      { label: "Studio", href: "/aktivity", icon: Activity, subtitle: "aktivity a hry" },
      { label: "Pro školy", href: "/licence#licence", icon: School },
      { label: "Nápověda", href: "/napoveda", icon: HelpCircle },
    ];
  };

  const navItems = getNavItems();

  const isActive = (href: string) => {
    if (href.includes("?tab=")) {
      const [path, query] = href.split("?");
      return location.pathname === path && location.search === `?${query}`;
    }
    if (href === "/admin") {
      return location.pathname === "/admin" && !location.search;
    }
    return location.pathname.startsWith(href);
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/");
  };

  const handleNavClick = (href: string) => {
    if (href.includes("#")) {
      const [path, hash] = href.split("#");
      if (path === "/licence" && location.pathname === "/") {
        document.getElementById(hash)?.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    navigate(href);
  };

  return (
    <header
      className="fixed left-0 right-0 z-50 transition-all duration-300 border-b border-border/50"
      style={{
        background: "rgba(255,255,255,0.95)",
        backdropFilter: "blur(6px)",
        boxShadow: "0 2px 10px rgba(0,0,0,0.08)",
        height: "70px",
        top: "var(--demo-banner-h, 0px)",
      }}
    >
      <div className="container mx-auto flex items-center justify-between h-full px-4 md:px-8">
        <button onClick={() => navigate("/")} className="flex items-center justify-center cursor-pointer bg-transparent border-none p-0 gap-2 sm:gap-3 min-w-0 shrink overflow-hidden whitespace-nowrap">
          <img src={logo} alt="Bezli" className="h-9 w-auto shrink-0" />
          {branding?.custom_logo_url && (
            <>
              <span className="h-6 w-px bg-border" aria-hidden />
              <img
                src={branding.custom_logo_url}
                alt={branding.name}
                className="h-8 w-auto max-w-[72px] sm:max-w-[120px] min-w-0 object-contain"
              />
            </>
          )}
        </button>

        <div className="hidden md:flex items-center md:gap-3 lg:gap-6 min-w-0">
          <nav className="flex items-center gap-1 min-w-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <button
                  key={item.label}
                  title={item.subtitle ? `${item.label} – ${item.subtitle}` : item.label}
                  onClick={() => handleNavClick(item.href)}
                  className={`flex items-center gap-1.5 px-2 lg:px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-200 ${
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-primary hover:bg-muted/50"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden lg:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>
          {isLoggedIn ? (
            <div className="flex items-center gap-2 ml-2 border-l border-border pl-4 shrink-0">
              <SchoolViewSwitcher />
              <DemoRoleSwitch />
              <Button variant="ghost" size="sm" className="px-2 text-muted-foreground hover:text-primary" aria-label={unreadMessages ? `Zprávy, ${unreadMessages} nepřečtených` : "Zprávy"} onClick={() => navigate("/zpravy")}>
                <span className="relative inline-flex">
                  <MessagesSquare size={18} />
                  {unreadMessages > 0 && (
                    <span aria-hidden="true" className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold leading-[18px] text-center">
                      {unreadMessages > 99 ? "99+" : unreadMessages}
                    </span>
                  )}
                </span>
              </Button>
              {!isMobile && <NotificationBell />}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className={`gap-2 ${location.pathname === "/profil" || location.pathname === "/admin" ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-primary"}`}>
                    <User size={16} />
                    Menu
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 max-h-[70vh] overflow-y-auto overscroll-contain">
                  <DropdownMenuItem onClick={() => navigate("/profil")} className="gap-2 cursor-pointer">
                    <User size={16} />
                    Profil
                  </DropdownMenuItem>
                  {canAccessAdmin && (
                    <DropdownMenuItem onClick={() => navigate("/admin")} className="gap-2 cursor-pointer">
                      <Settings size={16} />
                      Administrace
                    </DropdownMenuItem>
                  )}
                  <RoleSwitchMenu variant="dropdown" />
                  {showPractice && userRole !== "teacher" && userRole !== "lektor" && <DropdownMenuItem onClick={() => navigate("/ucitel/digitalni-denik")} className="gap-2 cursor-pointer"><ClipboardList size={16} />Kontrola deníku praxe</DropdownMenuItem>}
                  {(userRole === "teacher" || userRole === "lektor") && (
                    <>
                      {teacherMenuGroups.map((group) => (
                        <div key={group.title}>
                          <DropdownMenuSeparator />
                          <DropdownMenuLabel className="text-xs uppercase tracking-wide text-muted-foreground">
                            {group.title}
                          </DropdownMenuLabel>
                          {group.items.map((item) => {
                            const Icon = item.icon;
                            return (
                              <DropdownMenuItem
                                key={item.href}
                                onClick={() => navigate(item.href)}
                                className="gap-2 cursor-pointer"
                              >
                                <Icon size={16} />
                                {item.label}
                                {item.subtitle && <span className="text-xs text-muted-foreground">– {item.subtitle}</span>}
                              </DropdownMenuItem>
                            );
                          })}
                        </div>
                      ))}
                      <DropdownMenuSeparator />
                    </>
                  )}
                  {userRole === "user" && studentExtraItems.length > 0 && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-xs uppercase tracking-wide text-muted-foreground">
                        Více
                      </DropdownMenuLabel>
                      {studentExtraItems.map((item) => {
                        const Icon = item.icon;
                        return (
                          <DropdownMenuItem
                            key={item.href}
                            onClick={() => navigate(item.href)}
                            className="gap-2 cursor-pointer"
                          >
                            <Icon size={16} />
                            {item.label}
                          </DropdownMenuItem>
                        );
                      })}
                      <DropdownMenuSeparator />
                    </>
                  )}
                  {ACADEMY_BY_ROLE[userRole ?? ""] && (
                    <DropdownMenuItem onClick={() => navigate(ACADEMY_BY_ROLE[userRole ?? ""])} className="gap-2 cursor-pointer">
                      <Award size={16} />
                      Bezli Akademie
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="gap-2 cursor-pointer">
                    <LogOut size={16} />
                    Odhlásit
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <Button variant="hero" size="sm" onClick={() => navigate("/auth")} className="gap-2 ml-2">
              <LogIn size={16} />
              Přihlásit se
            </Button>
          )}
        </div>

        <div className="md:hidden flex items-center gap-0.5 shrink-0">
        {isLoggedIn && (
          <button
            type="button"
            onClick={() => navigate("/zpravy")}
            className="relative h-11 w-11 flex items-center justify-center rounded-md text-muted-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={unreadMessages ? `Zprávy, ${unreadMessages} nepřečtených` : "Zprávy"}
            data-testid="mobile-messages-icon"
          >
            <MessagesSquare size={22} />
            {unreadMessages > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold leading-[18px] text-center" aria-hidden>
                {unreadMessages > 9 ? "9+" : unreadMessages}
              </span>
            )}
          </button>
        )}
        {isLoggedIn && isMobile && (
          <NotificationBell touch onUnreadChange={setUnreadNotifications} />
        )}
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="md:hidden text-foreground p-2 h-11 w-11 flex items-center justify-center"
          aria-label="Menu"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
        >
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="mobile-menu"
          className="md:hidden flex flex-col overflow-y-auto overscroll-contain bg-background border-t border-border animate-fade-in"
          style={{ maxHeight: "calc(100dvh - 70px - var(--demo-banner-h, 0px))" }}
        >
          <nav aria-label="Mobilní navigace" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-4">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <button
                    key={item.label}
                    onClick={() => { setMenuOpen(false); handleNavClick(item.href); }}
                    className={`flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium transition-colors text-left ${
                      active
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-primary hover:bg-muted/50"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>
                      {item.label}
                      {item.subtitle && (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {item.subtitle}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
              {(userRole === "teacher" || userRole === "lektor") && (
                teacherExtraItems.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname.startsWith(item.href);
                  return (
                    <button
                      key={item.href}
                      onClick={() => { setMenuOpen(false); navigate(item.href); }}
                      className={`flex items-center gap-3 pl-6 py-2 rounded-lg text-sm font-medium transition-colors text-left ${
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:text-primary hover:bg-muted/50"
                      }`}
                    >
                      <Icon size={16} />
                      {item.label}
                      {item.subtitle && <span className="text-xs text-muted-foreground">– {item.subtitle}</span>}
                    </button>
                  );
                })
              )}
              {showPractice && userRole !== "teacher" && userRole !== "lektor" && <Button variant="ghost" className="justify-start gap-3" onClick={() => { setMenuOpen(false); navigate("/ucitel/digitalni-denik"); }}><ClipboardList size={16} />Kontrola deníku praxe</Button>}
              {userRole === "user" && studentExtraItems.length > 0 && (
                <>
                  <button
                    type="button"
                    aria-expanded={studentMoreOpen}
                    aria-controls="mobile-student-more"
                    onClick={() => setStudentMoreOpen((open) => !open)}
                    className="flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium transition-colors text-left text-muted-foreground hover:text-primary hover:bg-muted/50"
                  >
                    <Layers className="w-5 h-5" />
                    Více
                    <ChevronDown className={`ml-auto w-5 h-5 transition-transform ${studentMoreOpen ? "rotate-180" : ""}`} aria-hidden />
                  </button>
                  {studentMoreOpen && (
                    <div id="mobile-student-more" className="flex flex-col gap-1">
                      {studentExtraItems.map((item) => {
                        const Icon = item.icon;
                        const active = location.pathname.startsWith(item.href);
                        return (
                          <button
                            key={item.href}
                            onClick={() => { setMenuOpen(false); navigate(item.href); }}
                            className={`flex items-center gap-3 pl-8 py-2 rounded-lg text-sm font-medium transition-colors text-left ${
                              active
                                ? "bg-primary/10 text-primary"
                                : "text-muted-foreground hover:text-primary hover:bg-muted/50"
                            }`}
                          >
                            <Icon size={16} />
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
              {isLoggedIn && ACADEMY_BY_ROLE[userRole ?? ""] && (
                <button
                  onClick={() => { setMenuOpen(false); navigate(ACADEMY_BY_ROLE[userRole ?? ""]); }}
                  className="flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium transition-colors text-left text-muted-foreground hover:text-primary hover:bg-muted/50"
                >
                  <Award className="w-5 h-5" /> Bezli Akademie
                </button>
              )}
              {isLoggedIn && (
                <div className="border-t border-border mt-2 pt-2">
                  <button onClick={() => { setMenuOpen(false); navigate("/zpravy"); }} className={`flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium transition-colors text-left w-full ${location.pathname === "/zpravy" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-primary"}`}>
                    <MessagesSquare size={18} /> <span className="font-semibold text-foreground">Zprávy</span>
                    {unreadMessages > 0 && (
                      <span className="ml-auto min-w-[22px] h-[22px] px-1.5 rounded-full bg-destructive text-destructive-foreground text-xs font-bold leading-[22px] text-center" aria-label={`${unreadMessages} nepřečtených`}>
                        {unreadMessages > 99 ? "99+" : unreadMessages}
                      </span>
                    )}
                  </button>
                  <button onClick={() => { setMenuOpen(false); navigate("/notifikace"); }} className={`flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium transition-colors text-left w-full ${location.pathname === "/notifikace" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-primary"}`}>
                    <Bell size={18} /> <span className="font-semibold text-foreground">Upozornění</span>
                    {unreadNotifications > 0 && (
                      <span className="ml-auto min-w-[22px] h-[22px] px-1.5 rounded-full bg-destructive text-destructive-foreground text-xs font-bold leading-[22px] text-center" aria-label={`${unreadNotifications} nepřečtených`}>
                        {unreadNotifications > 99 ? "99+" : unreadNotifications}
                      </span>
                    )}
                  </button>
                  {canAccessAdmin && (
                    <button onClick={() => { setMenuOpen(false); navigate("/admin"); }} className={`flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium transition-colors text-left w-full ${location.pathname === "/admin" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-primary"}`}>
                      <Settings size={18} /> Administrace
                    </button>
                  )}
                </div>
              )}
            </div>
          </nav>
          <div
            role="group"
            aria-label="Účet"
            className="sticky bottom-0 z-10 shrink-0 border-t border-border bg-background px-6 pt-3"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          >
            {isLoggedIn ? (
              <>
                <DemoRoleSwitch className="mb-2 w-full justify-center" />
                <button onClick={() => { setMenuOpen(false); navigate("/profil"); }} className={`flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium transition-colors text-left w-full ${location.pathname === "/profil" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-primary"}`}>
                  <User size={18} /> Profil
                </button>
                <RoleSwitchMenu variant="mobile" onDone={() => setMenuOpen(false)} />
                <button onClick={() => { setMenuOpen(false); handleLogout(); }} className="flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium text-muted-foreground hover:text-primary transition-colors text-left w-full">
                  <LogOut size={18} /> Odhlásit
                </button>
              </>
            ) : (
              <Button variant="hero" size="default" onClick={() => { setMenuOpen(false); navigate("/auth"); }} className="w-full justify-center">
                <LogIn size={16} /> Přihlásit se
              </Button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default SiteHeader;
