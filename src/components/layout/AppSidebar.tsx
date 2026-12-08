import {
  Activity,
  Bot,
  CheckCircle2,
  CheckSquare,
  FileCheck,
  FileText,
  History,
  LayoutDashboard,
  ListOrdered,
  PackageCheck,
  Plug,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { NavLink } from '@/components/NavLink';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';

interface NavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
  highlight?: 'pending' | 'waiting' | 'product';
}

export function AppSidebar() {
  const { metrics, userIdentity } = useWorkspaceCenter();

  const operationsNavItems: NavItem[] = [
    {
      title: 'Dashboard',
      url: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      title: 'All Requests',
      url: '/requests',
      icon: FileText,
    },
    {
      title: 'Pending Approvals',
      url: '/approvals',
      icon: CheckSquare,
      count: metrics.inboxCount,
      highlight: 'pending',
    },
    {
      title: 'Approved Requests',
      url: '/approved',
      icon: FileCheck,
      count: metrics.approved,
    },
    {
      title: 'Execution Queue',
      url: '/queue',
      icon: ListOrdered,
      count: metrics.queued,
    },
    {
      title: 'Active Operations',
      url: '/active',
      icon: Activity,
      count: metrics.active + metrics.waiting,
      highlight: metrics.waiting > 0 ? 'waiting' : undefined,
    },
    {
      title: 'Product Review',
      url: '/product-review',
      icon: PackageCheck,
      count: metrics.productReview,
      highlight: 'product',
    },
    {
      title: 'Completed',
      url: '/completed',
      icon: CheckCircle2,
    },
  ];

  const adminNavItems: NavItem[] = [
    {
      title: 'Agents & Systems',
      url: '/admin/agents',
      icon: Bot,
    },
    {
      title: 'Permission Rules',
      url: '/admin/permissions',
      icon: ShieldAlert,
    },
    {
      title: 'Approval Presets',
      url: '/admin/presets',
      icon: Sliders,
    },
    {
      title: 'Audit Log',
      url: '/admin/audit',
      icon: History,
    },
    {
      title: 'Integration Manager',
      url: '/admin/integrations',
      icon: Plug,
    },
    {
      title: 'Settings',
      url: '/admin/settings',
      icon: Settings,
    },
  ];

  const initials = userIdentity.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const renderBadge = (item: NavItem) => {
    if (!item.count || item.count <= 0) return null;
    const tone =
      item.highlight === 'pending' || item.highlight === 'waiting'
        ? 'bg-status-pending/20 text-status-pending border-status-pending/40'
        : item.highlight === 'product'
          ? 'bg-status-product-review/20 text-status-product-review border-status-product-review/40'
          : 'bg-muted text-muted-foreground border-border';

    return (
      <span
        className={`ml-auto inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[11px] font-mono font-medium border rounded-sm tabular-nums ${tone}`}
      >
        {item.count}
      </span>
    );
  };

  return (
    <Sidebar collapsible="icon" className="bg-sidebar-background border-r border-sidebar-border">
      <SidebarHeader className="h-14 px-4 flex items-center justify-start border-b border-sidebar-border w-full">
        <Link to="/dashboard" className="flex items-center gap-3 w-full min-w-0">
          <div className="p-1.5 rounded-sm bg-primary/15 border border-primary/30 shrink-0">
            <ShieldCheck className="h-4 w-4 text-primary" />
          </div>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <h1 className="text-sm font-semibold text-sidebar-foreground leading-tight truncate">
              Workspace Approvals
            </h1>
            <p className="text-[11px] text-muted-foreground leading-tight truncate">
              Slate Authorization Center
            </p>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-0">
        <SidebarGroup className="py-2">
          <SidebarGroupLabel className="text-[11px] font-semibold tracking-wider uppercase text-muted-foreground px-5">
            Operations
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0">
              {operationsNavItems.map((item) => (
                <SidebarMenuItem
                  key={item.url}
                  className="border-b border-sidebar-border/60 m-0 p-0"
                >
                  <SidebarMenuButton asChild tooltip={item.title} className="h-9 m-0 p-0">
                    <NavLink
                      to={item.url}
                      className="flex items-center justify-start gap-3 px-5 h-9 w-full rounded-none text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
                      activeClassName="bg-sidebar-accent text-primary font-medium border-l-2 border-primary"
                    >
                      <item.icon className="h-4 w-4 flex-shrink-0" />
                      <span className="truncate group-data-[collapsible=icon]:hidden">
                        {item.title}
                      </span>
                      <span className="ml-auto group-data-[collapsible=icon]:hidden">
                        {renderBadge(item)}
                      </span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="py-2">
          <SidebarGroupLabel className="text-[11px] font-semibold tracking-wider uppercase text-muted-foreground px-5">
            Administration
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0">
              {adminNavItems.map((item) => (
                <SidebarMenuItem
                  key={item.url}
                  className="border-b border-sidebar-border/60 m-0 p-0"
                >
                  <SidebarMenuButton asChild tooltip={item.title} className="h-9 m-0 p-0">
                    <NavLink
                      to={item.url}
                      className="flex items-center justify-start gap-3 px-5 h-9 w-full rounded-none text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
                      activeClassName="bg-sidebar-accent text-primary font-medium border-l-2 border-primary"
                    >
                      <item.icon className="h-4 w-4 flex-shrink-0" />
                      <span className="truncate group-data-[collapsible=icon]:hidden">
                        {item.title}
                      </span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-0">
        <Link
          to="/profile"
          className="flex items-center gap-3 p-3.5 hover:bg-sidebar-accent transition-colors"
        >
          <Avatar className="h-8 w-8 shrink-0 rounded-sm">
            <AvatarFallback className="bg-primary/15 text-primary text-xs rounded-sm font-mono">
              {initials || 'WO'}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <span className="text-xs font-medium text-sidebar-foreground truncate">
              {userIdentity.name}
            </span>
            <span className="text-[11px] text-muted-foreground capitalize truncate">
              {userIdentity.role} · Authority
            </span>
          </div>
        </Link>
      </SidebarFooter>
    </Sidebar>
  );
}
