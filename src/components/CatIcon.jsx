import { Bike, Gift, HandHeart, Home, MapPin, Package, Shirt, UtensilsCrossed, Wallet } from "lucide-react";

/** Line icons for donation categories and delivery states (replaces emoji icons). */
const ICONS = {
  food: UtensilsCrossed,
  clothes: Shirt,
  money: Wallet,
  other: Package,
  orphanage: Home,
  rider: Bike,
  pickup: MapPin,
  gift: Gift,
  heart: HandHeart,
};

export default function CatIcon({ kind, size = 22, strokeWidth = 2, className }) {
  const Icon = ICONS[kind] || Package;
  return <Icon size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}
