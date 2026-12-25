import {
  LayoutDashboard,
  Calendar,
  Heart,
  CreditCard,
  User,
  BookOpen,
  Megaphone,
  CalendarDays,
  Home,
  Bell,
  Clock,
  Radio,
  Package,
  Compass,
  HandHeart,
  HeartHandshake,
  Sparkles,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import TempleLogo from "@/components/TempleLogo";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";

const mainNav = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "My Bookings", url: "/dashboard/bookings", icon: Calendar },
  { title: "Favorite Pujas", url: "/dashboard/favorites", icon: Heart },
  { title: "Donations", url: "/dashboard/donations", icon: CreditCard },
  { title: "Notifications", url: "/dashboard/notifications", icon: Bell },
  { title: "Profile & Settings", url: "/dashboard/profile", icon: User },
];

const exploreNav = [
  { title: "Online Puja & Abhishek", url: "/dashboard/online-puja", icon: Sparkles },
  { title: "Agra Panchang", hiTitle: "आगरा पंचांग", url: "/dashboard/panchang", icon: CalendarDays },
  { title: "Book a Puja", url: "/dashboard/pujas", icon: BookOpen },
  { title: "Prasad Delivery", url: "/dashboard/services/prasad-delivery", icon: Package },
  { title: "Temple Tours", url: "/dashboard/services/temple-tours", icon: Compass },
  { title: "Volunteer Seva", url: "/dashboard/services/volunteer-registration", icon: HandHeart },
  { title: "Offer Donation", url: "/dashboard/donate", icon: HeartHandshake },
  { title: "Live Darshan", url: "/dashboard/live-darshan", icon: Radio },
  { title: "Darshan Timings", url: "/dashboard/darshan-timings", icon: Clock },
  { title: "Events", url: "/dashboard/events", icon: CalendarDays },
  { title: "Notice Board", url: "/dashboard/notice-board", icon: Megaphone },
  { title: "Public Site Home", url: "/", icon: Home },
];

export function UserSidebar() {
  const { open } = useSidebar();
  const { isHindi } = useLanguage();

  return (
    <Sidebar collapsible="icon" className="border-r border-border/70 bg-card/60 backdrop-blur-md">
      <SidebarHeader className="p-4 border-b border-border/70 bg-gradient-to-r from-primary/10 via-gold/10 to-transparent">
        <div className="flex items-center gap-3">
          <TempleLogo sizeClass="w-10 h-10" />
          {open && (
            <div className="overflow-hidden">
              <h2 className="font-heading text-sm font-bold text-foreground truncate">
                Devotee Portal
              </h2>
              <p className="text-[11px] text-muted-foreground truncate">
                Kailash Mahadev · Agra
              </p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-2">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold px-2">
            My Sanctuary
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {mainNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={item.title}>
                    <NavLink
                      to={item.url}
                      end={item.url === "/dashboard"}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
                      activeClassName="bg-gradient-to-r from-primary/15 to-gold/10 text-primary font-semibold border border-primary/20 shadow-xs"
                    >
                      <item.icon className="h-4 w-4 flex-shrink-0" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-1">
          <SidebarGroupLabel className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold px-2">
            Temple Seva & Darshan
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {exploreNav.map((item) => {
                const label = isHindi && (item as any).hiTitle ? (item as any).hiTitle : item.title;
                return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={label}>
                    <NavLink
                      to={item.url}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
                      activeClassName="bg-primary/10 text-primary font-medium"
                    >
                      <item.icon className="h-4 w-4 flex-shrink-0" />
                      <span>{label}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );})}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {open && (
        <SidebarFooter className="p-3 border-t border-border/60">
          <div className="rounded-xl bg-gradient-to-br from-maroon/10 via-primary/5 to-gold/10 border border-primary/15 px-3 py-2.5 text-center">
            <p className="text-[11px] font-medium text-foreground">हर हर महादेव</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Sikandra · Agra · Yamuna Bank
            </p>
          </div>
        </SidebarFooter>
      )}
    </Sidebar>
  );
}
