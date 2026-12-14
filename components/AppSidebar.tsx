import {
  LayoutDashboard,
  Sparkle,
  FileText,
  Coins,
  ShieldCheck,
  User,
  CreditCard,
  Settings,
  ChevronUp,
  Plus,
  Projector,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from './ui/sidebar';
import Image from 'next/image';
import { ModeToggle } from './ModeToggle';
import { SidebarLink, SidebarNavButton } from './SidebarLink';
import { NavUser } from './NavUser';
import { WorldClock } from './WorldClock';

// Suggestions section items
const suggestionItems = [
  {
    title: 'Dashboard',
    url: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    title: 'Investments',
    url: '/investments',
    icon: Coins,
  },
  {
    title: 'Real Capital',
    url: '/real-capital',
    icon: ShieldCheck,
  },
  {
    title: 'Documents',
    url: '/upload',
    icon: FileText,
  },
  {
    title: 'Wealth Growth',
    url: '/wealth-growth',
    icon: Sparkle,
  },
  {
    title: 'Settings',
    url: '/settings',
    icon: Settings,
  },
];

// Settings section items
const settingsItems = [
  {
    title: 'Profile',
    url: '#',
    icon: User,
    shortcut: '⌘P',
  },
  {
    title: 'Billing',
    url: '#',
    icon: CreditCard,
    shortcut: '⌘B',
  },
  {
    title: 'Settings',
    url: '#',
    icon: Settings,
    shortcut: '⌘S',
  },
  {
    title: 'Appearance',
    url: '#',
    icon: Projector,
    shortcut: '⌘A',
  },
];

const AppSidebar = async () => {
  return (
    <Sidebar collapsible='icon'>
      <SidebarHeader className='py-4'>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className='h-auto py-3 px-2'>
              <SidebarLink
                href='/dashboard'
                className='flex items-center justify-center w-full'
              >
                <div className='w-full max-w-[200px] aspect-square relative group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:h-8 p-1'>
                  <Image
                    src='/logo/colour-logo_no-background.svg'
                    alt='logo'
                    fill
                    className='object-contain'
                    priority
                  />
                </div>
              </SidebarLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarSeparator />

        {/* Suggestions Section */}
        <SidebarGroup>
          <SidebarGroupLabel className='lg:text-base'>
            Suggestions
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {suggestionItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarNavButton href={item.url}>
                    <item.icon />
                    <span className='lg:text-base'>{item.title}</span>
                  </SidebarNavButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator />
        {/* World Clock Section - Comment out to fix ReferenceError */}
        <SidebarGroup className='group-data-[collapsible=icon]:hidden px-0'>
          <SidebarGroupLabel className='px-4 lg:text-base whitespace-nowrap'>
            World Markets Time
          </SidebarGroupLabel>
          <SidebarGroupContent className='overflow-hidden'>
            <WorldClock />
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Settings Section */}
        {/* <SidebarGroup>
          <SidebarGroupLabel className='lg:text-base'>
            Settings
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {settingsItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <SidebarLink href={item.url}>
                      <item.icon />
                      <span className='lg:text-base'>{item.title}</span>
                      {item.shortcut && (
                        <span className='ml-auto text-xs text-muted-foreground lg:text-sm'>
                          {item.shortcut}
                        </span>
                      )}
                    </SidebarLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup> */}

        {/* Projects Section */}
        {/* <SidebarGroup>
          <SidebarGroupLabel className='lg:text-base'>
            Projects
          </SidebarGroupLabel>
          <SidebarGroupAction>
            <Plus /> <span className='sr-only'>Add Project</span>
          </SidebarGroupAction>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <SidebarLink href='/#'>
                    <Projector />
                    <span className='lg:text-base'>See All Projects</span>
                  </SidebarLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <SidebarLink href='/#'>
                    <Plus />
                    <span className='lg:text-base'>Add Project</span>
                  </SidebarLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup> */}
      </SidebarContent>

      <SidebarSeparator />

      {/* User Section */}
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size='lg' asChild>
              <ModeToggle showLabel />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <NavUser />
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AppSidebar;
