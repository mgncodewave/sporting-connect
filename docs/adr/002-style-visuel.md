# ADR 002 — Style visuel « cartes flottantes »

- Statut : accepté (21/12/2026, demande de Richard : « plus proche de la capture »)
- Contexte : capture de référence de type dashboard Dribbble (fond clair, grandes cartes blanches très arrondies, navigation en pills centrée, pill active sombre, accent orange, gros chiffres). La charte (tokens JSON) fixe marine/orange/Montserrat/Inter et un rayon max de 20 px.
- Décision : on garde les couleurs et polices de la charte, on adopte la grammaire de la capture :
  - nouveaux tokens `radius.xl = 28px`, `radius.2xl = 36px`, `surface.canvas` (dégradé clair), `shadow.float` ;
  - pill active et boutons secondaires pleins en `navy.900` (au lieu du noir de la capture) ;
  - bouton primaire orange avec texte marine (règle de contraste du CLAUDE.md, la capture utilise du blanc sur orange qui échoue en WCAG AA, ~2,9:1).
- Conséquences : `docs/04_fiche_design_ux_ui.md` devra intégrer ces tokens (à faire à la prochaine mise à jour du document) ; la maquette HTML reste la référence de contenu et de parcours, la capture celle du style.
