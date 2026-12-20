"use client";

import { useCart } from "@/context/CartContext";
import { useCartUI } from "@/context/CartUIContext";
import { ShoppingBag } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import styles from "./BottomCartBar.module.css";

export default function BottomCartBar() {
  const pathname = usePathname();
  const t = useTranslations("Cart");

  const { totalItems, totalPrice } = useCart();
  const { openCart, isCartOpen } = useCartUI();

  if (pathname === "/checkout") return null;
  if (totalItems === 0) return null;
  if (isCartOpen) return null;

  return (
    <button type="button" className={styles.bar} onClick={openCart}>
      <div className={styles.content}>
        <div className={styles.left}>
          <ShoppingBag size={20} className={styles.icon} aria-hidden="true" />

          <span className={styles.count}>
            {t("itemCount", { count: totalItems })}
          </span>
        </div>

        <div className={styles.right}>
          <span className={styles.total}>{totalPrice} kr.</span>

          <span className={styles.arrow} aria-hidden="true">
            →
          </span>
        </div>
      </div>
    </button>
  );
}
