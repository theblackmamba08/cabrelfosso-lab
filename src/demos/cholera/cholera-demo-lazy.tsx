"use client";

import dynamic from "next/dynamic";

/** Enveloppe cliente : le code de l'expérience et son Worker sont dans un fichier à part (voir projectile-demo-lazy). */
export const CholeraDemoLazy = dynamic(() => import("./cholera-demo"));
