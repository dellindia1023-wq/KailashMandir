import {
  LayoutDashboard,
  Calendar,
  Megaphone,
  User,
  Bell,
  Clock,
  Radio,
  Home,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import TempleLogo from "@/components/TempleLogo";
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

const sanctuaryNav = [
  { title: "Dashboard", url: "/priest", icon: LayoutDashboard },
  { title: "Assigned Pujas", url: "/priest/schedule", icon: Calendar },
  { title: "Notifications", url: "/priest/notifications", icon: Bell },
  { title: "Priest Profile", url: "/priest/profile", icon: User },
];

const templeNav = [
  { title: "Notice Board", url: "/priest/notices", icon: Megaphone },
  { title: "Darshan Timings", url: "/priest/darshan-timings", icon: Clock },
  { title: "Live Darshan", url: "/priest/live-darshan", icon: Radio },
  { title: "Public Site Home", url: "/", icon: Home },
];

export function PriestSidebar() {
  const { open } = useSidebar();

  return (
    <Sidebar collapsible="icon" className="border-r border-border/70 bg-card/60 backdrop-blur-md">
      <SidebarHeader className="p-4 border-b border-border/70 bg-gradient-to-r from-maroon/15 via-primary/10 to-transparent">
        <div className="flex items-center gap-3">
          <TempleLogo sizeClass="w-10 h-10" />
          {open && (
            <div className="overflow-hidden">
              <h2 className="font-heading text-sm font-bold text-foreground truncate">
                Acharya Portal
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
            Priest Sanctuary
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {sanctuaryNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={item.title}>
                    <NavLink
                      to={item.url}
                      end={item.url === "/priest"}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
                      activeClassName="bg-gradient-to-r from-maroon/15 to-primary/10 text-primary font-semibold border border-primary/20 shadow-xs"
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
            Temple Schedule
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {templeNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={item.title}>
                    <NavLink
                      to={item.url}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
                      activeClassName="bg-primary/10 text-primary font-medium"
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
      </SidebarContent>

      {open && (
        <SidebarFooter className="p-3 border-t border-border/60">
          <div className="rounded-xl bg-gradient-to-br from-maroon/15 via-primary/5 to-gold/10 border border-primary/15 px-3 py-2.5 text-center">
            <p className="text-[11px] font-medium text-foreground">ॐ नमः शिवाय</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Vedic Acharya Sanctuary
            </p>
          </div>
        </SidebarFooter>
      )}
    </Sidebar>
  );
}
