# Consigne L6 — Choléra : l’eau ou le contact ?

Rédigée par Claude (projet claude.ai « Labo ») le 26 décembre 2026, pour Claude Code.

Cette consigne a **deux parties**. Exécute la **partie 1** maintenant. N’exécute la **partie 2** que lorsque Jospin te l’écrit explicitement (« Partie 2 »), après relecture et fusion de la partie 1.

## 0. Contexte

L5 est en ligne depuis le 28 novembre 2026 (`main` à `79f9be0`). L6 ajoute une expérience d’informatique sur une épidémie simulée : le visiteur choisit une action, puis un calcul bayésien dans un Web Worker montre ce que les données apprennent. La loi d’Ohm et le jeu de la vie sont repoussés.

**Fichiers fournis** (non commités) :
- `docs/a-integrer/cahier-des-charges.md` : **version 1.2**, md5 `4cb11e4a84b2c6e5b9351fefaae2e435` ;
- `docs/a-integrer/l6-cholera.md` : cette consigne ;
- `C:\dev\cholera-water-or-contact` : dépôt Python de référence, **en lecture seule** (tu n’y écris rien).

Un fichier `docs/a-integrer/versions-l5.txt` peut aussi être présent : supprime-le (ses deux identifiants sont dans le cahier 1.2). Tout autre fichier dans `docs/a-integrer/` : arrête-toi et signale-le.

**Source de vérité** : le cahier 1.2, surtout les sections 2, 3 et 5, l’annexe D.2 (générateur) et l’**annexe G**. Les textes sont repris mot pour mot ; seule la typographie des espaces est appliquée dans le code. Pour un détail de calcul, `src/cholera_wc/` du dépôt Python précise l’annexe G.

**Portfolio** : tu n’y touches pas.

---

## PARTIE 1 — construire (branche, pas de pull request, pas de déploiement)

### 1. Préparation

1. `git switch main`, `git pull --ff-only`. `docs/cahier-des-charges.md` doit être la version 1.1 (md5 `b85faf6f983a362ce25c3e81749f1f9c`). Sinon, arrête-toi. `git status` ne montre que `docs/a-integrer/`.
2. Compare les deux cahiers (`git diff --no-index`). Changent seulement : la ligne 3 ; la ligne « Une expérience d’informatique » (section 2) ; dans la section 3, une ligne nouvelle pour le choléra, et l’étape des lignes Ohm, jeu de la vie et IA explicable ; dans la section 8, les lignes L5, L6 et « Ensuite » ; la nouvelle annexe G avant « ## Historique » ; une ligne d’historique « Version 1.2 ». Tout autre écart : arrête-toi et montre-le.
3. Branche `etape/l6-cholera`. Premier commit, « L6 : cahier des charges 1.2 et consigne » : le cahier remplace `docs/cahier-des-charges.md` ; la consigne va dans `docs/consignes/` ; suppression de `docs/a-integrer/`.
4. `npm ci`, `npm test` : tout passe avant d’écrire du code. Sinon, arrête-toi.

### 2. Principes

- **TDD.** Chaque calcul est une fonction pure testée avec les valeurs de contrôle de l’annexe G. N’ajuste **jamais** une valeur attendue. Un écart supérieur à la tolérance vient presque toujours d’un ordre de tirage ou d’opérations différent : compare avec le Python, étape par étape.
- **Réutilise** : `three-sat/random.ts` (sans le modifier : la clé de l’annexe G se passe à `xoshiroState`), `parseSeed`, `ActionButton`, `fill`, `LawText`, les classes de champ, le modèle de dialogue de `curve-runner.ts`, le gabarit et le registre. Aucune nouvelle dépendance.
- Avant tout code qui dépend d’une version, lis la documentation du dépôt (`node_modules/next/dist/docs/`) ou la documentation officielle, et cite-la dans le rapport.

### 3. Travail, dans cet ordre (un commit par étape)

1. **Modèle** (`src/demos/cholera/model.ts`) : nouvelles infections par semaine, vitesse de croissance λ, cas moyens. Tests : tableau « Modèle » et « Cas moyens » de l’annexe G ; rien ne change avant la semaine 10.
2. **Hasard et cas observés** (`outbreak.ts`) : clé, nombre uniforme, tirages, épidémie cachée, cas des deux quartiers. Tests : sorties du générateur, épidémies cachées, toutes les séries de cas de l’annexe G ; les 9 premières semaines sont les mêmes quelle que soit l’action.
3. **Estimation** (`estimate.ts`) : log-densité, marche d’ensemble, intervalle. Écris-la pour avancer par tranches (par exemple 100 tours), afin que le Worker annonce sa progression sans changer le résultat. Tests : les huit estimations de l’annexe G, tolérance 10⁻⁶ ; même résultat quelle que soit la taille des tranches ; −∞ hors de la boîte. Tableaux typés réutilisés dans la boucle, pas d’allocation par proposition.
4. **Worker et dialogue** (`estimate.worker.ts`, `estimate-runner.ts`, `state.ts`) : une demande, des messages de progression, un résultat ; « Arrêter » termine le Worker ; la réponse d’un Worker arrêté est ignorée ; une erreur du Worker affiche « Calcul arrêté. ». Tests sans navigateur, avec un faux Worker.
5. **Figures** (`cases-figure.tsx`, `interval-figure.tsx`, `twins-figure.tsx`) : fonctions de mise à l’échelle pures et testées ; SVG aux jetons du design system ; lisibles de 360 à 1920 px sans défilement horizontal ; résumé textuel. Utilise `ChartFigure` seulement si c’est possible sans modifier 3-SAT.
6. **Composant et page** (`cholera-demo.tsx`, `cholera-demo-lazy.tsx`, `experiment-page.tsx`) dans cet ordre : avertissement ; « Décidez » ; « Que savez-vous maintenant ? » ; « Deux épidémies jumelles » ; « Ce que montrent 100 épidémies simulées » ; puis « Comment ça marche ? », hypothèses, « À essayer », sources, lien vers le portfolio.
   - L’avertissement est visible sans action du visiteur, juste sous l’introduction.
   - Boutons radio natifs dans un `fieldset` avec `legend`. « Nouvelle épidémie » : graine suivante (après 999 999, retour à 1), choix et résultats effacés. Changer la graine efface aussi les résultats.
   - Au départ, la figure montre les 9 semaines observées des deux quartiers ; après le calcul, 13 semaines. Les 4 nouvelles semaines n’apparaissent qu’à la fin du calcul.
   - **L’épidémie cachée ne doit apparaître nulle part dans le DOM avant « Révéler »** : test.
   - Tableaux HTML avec `caption` et en-têtes `scope`.
   - Pendant un calcul : réglages désactivés, progression visible, « Arrêter » utilisable. Annonce seulement à la fin ou à l’arrêt.
7. **Textes** (`fr.ts`, `en.ts`) et tests de textes : chaque chaîne des nouvelles clés se trouve mot pour mot dans sa partie de l’annexe G ; paragraphes et questions entiers. `plainMath` : ajoute les indices `I` et `W` (« β_I », « β_W »). Les sections qui finissent aujourd’hui à « ## Historique » finissent à « ## Annexe G ». Mention de niveau masquée, `TODO(Jospin)` dans le code seulement.
8. **Registre, carte, SEO** : `cholera`, catégorie `computing`, noms d’adresse `cholera-eau-ou-contact` / `cholera-water-or-contact`, après `estimating-pi`, publiée. Petite figure décorative originale (SVG, jetons, sans texte ; par exemple une goutte et deux points reliés). `sitemap.xml` : **24 adresses**, avec hreflang. Images de partage des deux pages. `BreadcrumbList` égal au fil d’Ariane.
9. **Chargement** : le code de l’expérience et son Worker ne sont chargés que sur leur page (test sur `out/`, comme 3-SAT).
10. **Documents** : `docs/maintenance.md` (l’expérience, le dépôt de référence, règle « ne jamais changer le modèle sans nouvelle version du cahier et nouvelles valeurs calculées par le dépôt Python »), `docs/design-system.md` (figures).

### 4. Hors périmètre

Aucune modification des autres expériences ni de leurs valeurs. Pas de portfolio, pas de jeton Web Analytics, pas de Rust, aucun texte absent du cahier, aucune donnée réelle d’épidémie.

### 5. Vérifications et rapport de la partie 1

1. `npm run check` et `npm run test:integration` réussis.
2. `npm run preview`, puis `npm run smoke -- http://localhost:8787` et `npm run linkcheck -- http://localhost:8787`. Un lien DOI refusé aux outils automatiques (403) : signale-le, ne le change pas. Le lien du dépôt GitHub doit répondre 200 ; sinon, Jospin doit d’abord le publier : signale-le.
3. Dans le navigateur, en français **et en anglais** : graine 2026 avec les trois choix (intervalles de l’annexe G, arrondis à l’entier) ; graine 2 avec les trois choix ; « Arrêter » pendant un calcul, puis relancer ; graine invalide ; « Nouvelle épidémie » ; « Révéler » ; les trois actions des épidémies jumelles ; 360, 768, 1280 et 1920 px ; thèmes sombre et clair ; clavier ; sans JavaScript ; `prefers-reduced-motion` ; aucune erreur dans la console (CSP comprise).
4. Mesure la durée d’un calcul complet (deux estimations) sur ton poste, puis avec le processeur ralenti 4 fois (outils de développement). Donne les deux valeurs. Ne réduis pas le nombre de tours toi-même.
5. Arrête tous tes serveurs et vérifie qu’aucun processus lancé par toi ne reste ouvert.
6. Pousse la branche. N’ouvre pas la pull request.
7. Rapport de `CLAUDE.md`, plus : les deux durées ; les liens de sources et leur statut.

---

## PARTIE 2 — publier (seulement quand Jospin écrit « Partie 2 »)

Préalables confirmés par Jospin : partie 1 fusionnée dans `main` (en squash) ; dépôt `cholera-water-or-contact` public ; `npx wrangler whoami` montre son compte.

1. `git switch main`, `git pull --ff-only`, `npm ci`, `npm run check`.
2. Note l’identifiant complet de la version en ligne (`npx wrangler deployments list`), pour un éventuel retour arrière.
3. `npm run deploy`. Note l’identifiant de la nouvelle version.
4. `npm run smoke -- https://lab.cabrelfosso.com` et `npm run linkcheck -- https://lab.cabrelfosso.com`.
5. Rends compte : les deux identifiants, les résultats, la commande de retour arrière. Écris aussi les deux identifiants dans `docs/a-integrer/versions-l6.txt` (non commité).

En cas d’échec : arrête-toi, ne tente aucun contournement en production, et rends compte.
