import {
  FileText,
  FolderArchive,
  Warehouse,
  Users,
  FilePlus2,
  Layers,
  Send,
  Truck,
  TrainFront,
  Fuel,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";

export type NavChild = {
  label: string;
  href: string;
};

export type NavItem = {
  label: string;
  href?: string;
  icon: LucideIcon;
  badge?: string;
  children?: NavChild[];
};

export type NavSection = {
  title: string;
  items: NavItem[];
};

/** Sidebar structure mirrored from the original cargo.customs.uz layout. */
export const NAV: NavSection[] = [
  {
    title: "Xizmatlar",
    items: [
      { label: "E-kontrakt", href: "/e-kontrakt", icon: FileText },
      { label: "E-Arxiv", href: "/e-arxiv", icon: FolderArchive },
      { label: "Yuk operatsiyalari", href: "/yuk-operatsiyalari", icon: Warehouse },
      { label: "TIF ishtirokchilari ro‘yxati", href: "/tif-ishtirokchilari", icon: Users },
    ],
  },
  {
    title: "Export, Import, Tranzit",
    items: [
      { label: "Deklaratsiya yaratish", href: "/declarations/create", icon: FilePlus2 },
      { label: "Yangi deklaratsiyalar", href: "/declarations/new", icon: Layers, badge: "1217" },
      {
        label: "Yuborilgan deklaratsiyalar",
        icon: Send,
        children: [
          { label: "Avto transport", href: "/declarations/sent/avto" },
          { label: "Temir yo‘l transporti", href: "/declarations/sent/temir-yol" },
          { label: "Energiya resurslari", href: "/declarations/sent/energiya" },
          { label: "E-Kommersiya", href: "/declarations/sent/e-kommersiya" },
        ],
      },
    ],
  },
];

export const TRANSPORT_TYPES = [
  { value: "10", label: "Dengiz transporti", emoji: "🚢" },
  { value: "20", label: "Yuk mashina", emoji: "🚚" },
  { value: "30", label: "Avtotransport", emoji: "🚛" },
  { value: "40", label: "Havo transporti", emoji: "✈️" },
  { value: "50", label: "Temir yo‘l", emoji: "🚆" },
];

export const CUSTOMS_POSTS = [
  { value: "03002", label: "03002 - Do‘stlik chegara posti (Andijan)" },
  { value: "26015", label: "26015 - Toshkent “Avtoyuk” posti" },
  { value: "10101", label: "10101 - Yallama chegara posti" },
];

export const COUNTRIES = [
  { value: "156", label: "156 - Xitoy", flag: "🇨🇳" },
  { value: "860", label: "860 - O‘zbekiston", flag: "🇺🇿" },
  { value: "643", label: "643 - Rossiya", flag: "🇷🇺" },
  { value: "398", label: "398 - Qozog‘iston", flag: "🇰🇿" },
  { value: "417", label: "417 - Qirg‘iziston", flag: "🇰🇬" },
];
