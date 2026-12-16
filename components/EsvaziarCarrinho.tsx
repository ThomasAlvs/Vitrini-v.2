"use client";

import { useEffect } from "react";
import { esvaziarCarrinho } from "@/lib/carrinho";

export function EsvaziarCarrinho({ slug }: { slug: string }) {
  useEffect(() => esvaziarCarrinho(slug), [slug]);
  return null;
}
