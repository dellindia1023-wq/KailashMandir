import {
  LayoutDashboard,
  Truck,
  Package,
  Bell,
  Building2,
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

const dealerNav = [
  { title: "Dealer Dashboard", url: "/dealer", icon: LayoutDashboard },
  { title: "Purchase Orders", url: "/dealer/orders", icon: Truck },
  { title: "Supply Rate Card", url: "/dealer/catalog", icon: Package },
  { title: "Notifications", url: "/dealer/notifications", icon: Bell },
  { title: "Firm Profile", url: "/dealer/profile", icon: Building2 },
  { title: "Public Site Home", url: "/", icon: Home },
];

export function DealerSidebar() {
  const { open } = useSidebar();

  return (
    <Sidebar collapsible="icon" className="border-r border-border/70 bg-card/60 backdrop-blur-md">
      <SidebarHeader className="p-4 border-b border-border/70 bg-gradient-to-r from-emerald-500/10 via-amber-500/10 to-transparent">
        <div className="flex items-center gap-3">
          <TempleLogo sizeClass="w-10 h-10" />
          {open && (
            <div className="overflow-hidden">
              <h2 className="font-heading text-sm font-bold text-foreground truncate">
                Dealer Portal
              </h2>
              <p className="text-[11px] text-muted-foreground truncate">
                Kailash Mahadev · Store
              </p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-3">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold px-2">
            Vendor Console
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {dealerNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={item.title}>
                    <NavLink
                      to={item.url}
                      end={item.url === "/dealer"}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-emerald-500/10 hover:text-foreground"
                      activeClassName="bg-gradient-to-r from-emerald-500/15 to-amber-500/10 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-500/20 shadow-xs"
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
          <div className="rounded-xl bg-gradient-to-br from-emerald-500/10 via-primary/5 to-gold/10 border border-emerald-500/20 px-3 py-2.5 text-center">
            <p className="text-[11px] font-semibold text-foreground">Authorized Supplier</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Super Admin Verified Vendor
            </p>
          </div>
        </SidebarFooter>
      )}
    </Sidebar>
  );
}
