import {
  Users, UserCheck, Clock, Wallet, ShieldCheck, UserPlus, GraduationCap, Target, TrendingUp, Bot, GitBranch, HardHat,
  Calculator, Package, Handshake, ShoppingCart, FileSignature, Landmark, LayoutDashboard, Building2, Grid3x3, Contact,
  Megaphone, Store, CalendarCheck, CreditCard, Percent, BarChart3, Truck, Route, MapPin, Warehouse, ClipboardList, Boxes,
  FileText, ScanText, BookOpen, BrainCircuit, Workflow, Code2, Layers, Sparkles, Database, LineChart, Plug, Lock, Factory,
  Stethoscope, Hotel, Briefcase, Network, Search, Rocket, LifeBuoy, CheckCircle2, Server, Cloud, Cpu, MessageSquare, Globe,
  Settings, Compass, Puzzle, RefreshCw, UsersRound, Gauge, Zap, Link, FolderKanban, FileCheck, Mail, Phone, Utensils, Home,
  Award, Trophy, Medal, Smartphone, Flag,
  type LucideIcon, type LucideProps,
} from 'lucide-react'

const map: Record<string, LucideIcon> = {
  users: Users, 'user-check': UserCheck, clock: Clock, wallet: Wallet, 'shield-check': ShieldCheck, 'user-plus': UserPlus,
  'graduation-cap': GraduationCap, target: Target, 'trending-up': TrendingUp, bot: Bot, 'git-branch': GitBranch, 'hard-hat': HardHat,
  calculator: Calculator, package: Package, handshake: Handshake, 'shopping-cart': ShoppingCart, 'file-signature': FileSignature,
  landmark: Landmark, 'layout-dashboard': LayoutDashboard, 'building-2': Building2, 'grid-3x3': Grid3x3, contact: Contact,
  megaphone: Megaphone, store: Store, 'calendar-check': CalendarCheck, 'credit-card': CreditCard, percent: Percent,
  'bar-chart-3': BarChart3, truck: Truck, route: Route, 'map-pin': MapPin, warehouse: Warehouse, 'clipboard-list': ClipboardList,
  boxes: Boxes, 'file-text': FileText, 'scan-text': ScanText, 'book-open': BookOpen, 'brain-circuit': BrainCircuit,
  workflow: Workflow, 'code-2': Code2, layers: Layers, sparkles: Sparkles, database: Database, 'line-chart': LineChart, plug: Plug,
  lock: Lock, factory: Factory, stethoscope: Stethoscope, hotel: Hotel, briefcase: Briefcase, network: Network, search: Search,
  rocket: Rocket, 'life-buoy': LifeBuoy, 'check-circle': CheckCircle2, server: Server, cloud: Cloud, cpu: Cpu,
  'message-square': MessageSquare, globe: Globe, settings: Settings, compass: Compass, puzzle: Puzzle, 'refresh-cw': RefreshCw,
  'users-round': UsersRound, gauge: Gauge, zap: Zap, link: Link, 'folder-kanban': FolderKanban, 'file-check': FileCheck,
  mail: Mail, phone: Phone, utensils: Utensils, home: Home,
  award: Award, trophy: Trophy, medal: Medal, smartphone: Smartphone, flag: Flag,
}

export const iconNames = Object.keys(map).sort()

export function Icon({ name, ...props }: { name?: string } & LucideProps) {
  const C = (name && map[name]) || Sparkles
  return <C aria-hidden="true" strokeWidth={1.75} {...props} />
}
