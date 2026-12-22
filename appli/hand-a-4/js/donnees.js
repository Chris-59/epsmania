/* Hand à 4 · Copyright (C) 2026 Christophe Honthaas · SPDX-License-Identifier: GPL-3.0-or-later
   Contenus didactiques : forme scolaire de pratique (FSP), règles, situations, pouvoirs, sources.
   D'après P. Jeannin et Y. Tomaszower (conférence et atelier AEEPS Nancy-Metz, 2025 ; atelier de pratique AEEPS).
   Chaque contenu indique sa source. */
"use strict";
const H4 = {};

/* Les quatre niveaux de joueurs et l'habillage de la FSP générique */
H4.niveaux = [
  { id: "deb", nom: "Débutants", coul: "s",
    regles: ["Engagement par le gardien", "Zone favorable de marque matérialisée", "Défense individuelle tout terrain", "Pas de contact"],
    obs: "Jeu en grappe, passes en cloche, peu de tirs.",
    axe: "Disperser les défenseurs pour traverser et accéder à la zone favorable de marque.",
    preset: { depl: "course", contact: "aucun", engGB: true, extra: false, defense: "indiv-tout", zone: 5, tenue: 5 } },
  { id: "dbr", nom: "Débrouillés", coul: "b",
    regles: ["Engagement par le gardien ou au demi-terrain", "Zone favorable de marque matérialisée", "Défense individuelle demi-terrain", "Introduction du contrôle"],
    obs: "Jeu lent dans l'axe central, passes en cloche, peu de buts.",
    axe: "Écarter le jeu pour traverser rapidement le terrain en dispersant les défenseurs, et accéder en situation favorable de tir.",
    preset: { depl: "3p1d", contact: "toucher2", engGB: true, extra: true, defense: "indiv-demi", zone: 5, tenue: 5 } },
  { id: "cnf", nom: "Confirmés", coul: "l",
    regles: ["Engagement par le gardien et extra-balle", "Défense 2-1 individuelle puis de zone", "Contact en contrôle", "Pas de neutralisation"],
    obs: "La montée rapide de balle s'organise ; le jeu placé reste peu efficace, balle latérale.",
    axe: "S'organiser collectivement pour battre le rideau défensif.",
    preset: { depl: "federal", contact: "controle", engGB: true, extra: true, defense: "2-1", zone: 5, tenue: 3 } },
  { id: "exp", nom: "Experts", coul: "j",
    regles: ["Engagement par le gardien et extra-balle", "Défense 1-2 de zone", "Contact en contrôle", "Pas de neutralisation"],
    obs: "Jeu placé maîtrisé, recherche de l'espace libre.",
    axe: "S'organiser collectivement pour battre le rideau défensif en le contournant ou en le traversant par des changements de rythme.",
    preset: { depl: "federal", contact: "controle", engGB: true, extra: true, defense: "1-2", zone: 5, tenue: 3 } }
];
H4.niv = id => H4.niveaux.find(n => n.id === id) || H4.niveaux[0];

/* Règles réglables d'un terrain (« les règles sont éphémères ») */
H4.opts = {
  depl: { nom: "Déplacement du porteur", v: [
    ["course", "Hand de course : course illimitée, sans dribble"],
    ["3p1d", "3 pas, 1 dribble, 3 pas, de manière illimitée"],
    ["federal", "Règle fédérale : 3 pas, dribble"]] },
  contact: { nom: "Contact", v: [
    ["aucun", "Aucun contact"],
    ["toucher2", "Toucher à deux mains : le porteur s'arrête"],
    ["toucher1", "Toucher à une main"],
    ["controle", "Contrôle autorisé, neutralisation interdite"]] },
  defense: { nom: "Défense", v: [
    ["indiv-tout", "Individuelle tout terrain (chacun le sien)"],
    ["indiv-demi", "Individuelle demi-terrain"],
    ["2-1", "2-1 individuelle puis de zone"],
    ["1-2", "1-2 de zone"]] },
  tir: { nom: "Tir indirect", v: [
    ["rebond", "Tir à rebond"], ["lob", "Lob"], ["chabala", "Chabala"], ["roucoulette", "Roucoulette"], ["libre", "Trajectoire libre"]] }
};
H4.reglesBase = { depl: "course", contact: "aucun", defense: "indiv-tout", tir: "rebond", engGB: true, extra: false, exclusion: true, coin: true, mixite: true, zone: 5, tenue: 5, effectif: "4 contre 4 (3 joueurs de champ et 1 gardien)" };

/* Les 8 contraintes emblématiques, avec leur source dans les vidéos AEEPS */
H4.contraintes = [
  { nom: "Engagement par le gardien", txt: "Après un but, le gardien remet en jeu tout de suite : l'équipe file vers l'autre cible, ce qui favorise la montée rapide de balle. Plutôt pour les débutants et les débrouillés.", src: "Atelier AEEPS 2025, partie 1/3 ; conférence 3/4" },
  { nom: "Extra-balle", txt: "Un but marqué en contre-attaque (au plus une passe) ou en montée de balle (au moins deux passes) donne une balle de plus : l'équipe reste en attaque et doit alors attaquer une défense placée. Pour les meilleurs débrouillés et les confirmés.", src: "Conférence AEEPS 2025, partie 3/4 (5:03) et 4/4" },
  { nom: "Contact aménagé", txt: "D'abord sans contact, puis toucher, puis contrôle : le défenseur, bassin et appuis face à l'attaquant, peut mettre une main sur le bassin et une sur le bras. La neutralisation n'est jamais autorisée.", src: "Atelier AEEPS 2025, partie 1/3 (35:49)" },
  { nom: "Tir indirect", txt: "C'est la trajectoire qui est indirecte : rebond, puis lob, chabala, roucoulette. Il protège le gardien et rend la cible accessible à tous.", src: "Atelier AEEPS 2025, partie 1/3 (36:55)" },
  { nom: "Zone à plus ou moins 5 m", txt: "La distance de la zone se règle (de 4 à 5,5 m) selon les capacités des tireurs. Avec le tir indirect, elle rend la mixité possible.", src: "Atelier AEEPS 2025, partie 1/3 (38:44)" },
  { nom: "Jet de coin", txt: "Si un défenseur touche la balle avant la zone et qu'elle sort derrière la ligne de but, on réengage dans l'angle.", src: "Atelier AEEPS 2025, partie 1/3 (39:22)" },
  { nom: "Jeu en mixité", txt: "Mixité réfléchie : de genre et de niveau. Mêmes règles pour toutes et tous ; un but de fille vaut un but de garçon.", src: "Atelier AEEPS 2025 1/3, conférence 4/4" },
  { nom: "Exclusion le temps d'une possession", txt: "Un tir direct ou un contact non conforme fait sortir le joueur par la touche la plus proche ; il revient quand son équipe récupère la balle. Son équipe joue en infériorité.", src: "Atelier AEEPS 2025 1/3 (37:51), conférence 4/4 (8:23)" }
];

/* Pouvoirs du mode carrière (Hand à 4 PS) et médailles */
H4.pouvoirs = [
  { id: "trav", nom: "Traverseur", coul: "b", but: "Traverser le rideau défensif pour accéder à la zone favorable de marque." },
  { id: "marq", nom: "Marqueur", coul: "p", but: "Oser tirer, puis marquer en situation favorable de tir." },
  { id: "vol", nom: "Voleur de ballon", coul: "s", but: "Intercepter le plus tôt et le plus haut possible." },
  { id: "gb", nom: "Gardien", coul: "l", but: "Défendre la cible, relancer vite." },
  { id: "coach", nom: "Coach", coul: "j", but: "Lire les ratios de son équipe et proposer un choix au club." }
];
H4.medailles = [["", "—", "pas encore"], ["m1", "Bronze", "fragile"], ["m2", "Argent", "satisfaisant"], ["m3", "Or", "très satisfaisant"]];

/* Profils de démarquage (balles reçues pendant un match) */
H4.profils = [[0, 5, "Fantôme"], [6, 11, "Intermittent du spectacle"], [12, 999, "Super partenaire"]];

/* Barèmes du score (« gagner avec la manière ») */
H4.scores = {
  simple: { nom: "1 but = 1 point", txt: "Le score habituel." },
  zone: { nom: "Zone : 100 / 1", txt: "But en zone favorable de marque = 100 points, but marqué ailleurs = 1 point : on lit d'un coup d'œil les deux sortes de buts (atelier AEEPS 2025, 2/3)." },
  progressif: { nom: "Buteurs progressifs : 1, 2, 3…", txt: "Le 1er buteur vaut 1 point par but, le 2e buteur 2 points par but, le 3e 3 points… La valeur reste attachée au joueur pour tout le match (P. Jeannin, atelier de pratique)." },
  nouveaux: { nom: "Nouveaux buteurs : +100 et +1000", txt: "1 but = 1 point, +100 pour le premier but de chaque nouveau buteur, +1000 si toute l'équipe a marqué (situation Cours au but)." }
};

/* Les situations d'apprentissage (petites boucles) */
H4.situations = [
  { id: "jack", nom: "Jack a dit", pouvoir: "marq", ctx: "Manipulation", boucle: 1,
    but: "Gagner des pouvoirs moteurs du porteur de balle : contrôle, protection, feintes, enchaînements.",
    disp: "Chaque élève a un ballon ; le meneur annonce une tâche (« Jack a dit… ») que tous exécutent.",
    regles: "On ne fait la tâche que si elle commence par « Jack a dit ». Exemples vus en atelier : lancer la balle en l'air et la reprendre en atterrissant pieds joints, puis enchaîner 3 appuis, puis poser le dribble ; dribble bas en accompagnant avec les doigts.",
    score: "Pas de score : on observe l'enchaînement réception, appuis, dribble.",
    obs: "Ordre réception, appuis puis dribble : un indicateur de niveau.",
    src: "Annoncée dans l'atelier AEEPS 2025, partie 1/3 (46:43) ; échauffement de manipulation montré dans la partie 2/3." },
  { id: "course", nom: "Hand de course", pouvoir: "trav", ctx: "Grand espace", boucle: 2,
    but: "Tous traverseurs : progresser vers la cible en courant avec la balle.",
    disp: "3 équipes par terrain : 2 jouent, la 3e arbitre (2 arbitres) et observe (2 statisticiens). 4 contre 4.",
    regles: "Course illimitée avec la balle, marcher et dribble supprimés. Stade 1 : buts couchés, tir à deux mains, le défenseur ne peut qu'intercepter. Stade 2 : toucher à deux mains = le porteur s'arrête. Stade 3 : toucher à une main. Stade 4 : on relève le but. Stade 5 (débrouillés) : on fait évoluer la défense.",
    score: "1 but = 1 point. Recueil : buts et montées de balle ; symbole tortue, Vélib' ou TGV selon l'efficacité.",
    obs: "Tir / Possession : combien de montées de balle finissent par un tir.",
    src: "Atelier AEEPS 2025, parties 2/3 et 3/3 ; conférence 3/4." },
  { id: "coursbut", nom: "Cours au but", pouvoir: "marq", ctx: "Proximité de la zone", boucle: 0,
    but: "Tous marqueurs : entrer dans la zone de tir en situation favorable ; chaque équipier devient indispensable.",
    disp: "Tournoi triangulaire en 5 contre 5 : 4 joueurs et 1 renvoyeur qui relance vite vers l'avant. Une équipe arbitre et compte. Équipes homogènes entre elles et en leur sein.",
    regles: "Engagement par le gardien après chaque but.",
    score: "1 but = 1 point, +100 pour chaque premier but d'un nouveau buteur, +1000 si les 5 joueurs marquent.",
    obs: "Nombre de buteurs différents ; But / Tir.",
    src: "" },
  { id: "goal", nom: "Goal à goal", pouvoir: "marq", ctx: "Duel tireur / gardien", boucle: 3,
    but: "Tous marqueurs, tous gardiens : tirer puis replier très vite.",
    disp: "Deux équipes par terrain, joueurs numérotés : les deux n°1 s'opposent au coup de sifflet, puis les n°2… Les partenaires attendent autour de la cible avec des ballons pour relancer le gardien devenu attaquant. 45 s à 1 min par joueur.",
    regles: "Étape 1 : tir avant la ligne médiane, pour l'armé du bras. Étape 2 : tir au plot placé entre la ligne médiane et la zone, ou derrière, pour enchaîner course et tir. Étape 3 : tir à la zone, tir indirect obligatoire, revanche.",
    score: "Compteur + / − par joueur ou par équipe (but ou tir raté), pourcentage direct. Un arbitre compte les points.",
    obs: "But / Tir. En vidéo différée : « le ballon passe-t-il au-dessus de la tête au déclenchement ? »",
    src: "Atelier AEEPS 2025, parties 2/3 et 3/3 (« ma situation favorite », P. Jeannin)." },
  { id: "glisse", nom: "Glisse", pouvoir: "trav", ctx: "Proximité de la zone", boucle: 0,
    but: "Faire circuler la balle entre partenaires sans dribble, pour fluidifier le jeu.",
    disp: "À préciser par l'enseignant.",
    regles: "Glisser le ballon entre partenaires sans dribble.",
    score: "À préciser.",
    obs: "Multicouloirs / Monocouloir.",
    src: "La « glisse » est évoquée dans l'atelier AEEPS 2025, partie 3/3, pour le jeu au poste des confirmés." },
  { id: "seul", nom: "J'y vais seul", pouvoir: "trav", ctx: "Proximité de la zone", boucle: 0,
    but: "Lire le jeu : jouer seul si la situation favorable de tir est là, sinon passer.",
    disp: "À préciser par l'enseignant.",
    regles: "Le porteur choisit entre aller seul au tir et passer.",
    score: "Compteur + / − de bons choix du porteur, converti en pourcentage.",
    obs: "Pourcentage de bons choix ; « tir seul » = zone favorable de marque et situation favorable de tir.",
    src: "Compteur + / − de bons choix : atelier théorique, parties 3/6 et 4/6. « Tir seul » : conférence AEEPS 2025, partie 3/4." }
];
H4.contextes = [
  ["Grand espace", "Tous traverseurs", "Disperser pour traverser le rideau défensif."],
  ["Proximité de la zone", "Tous marqueurs", "Construire la situation favorable de tir contre une défense organisée."],
  ["Duel tireur / gardien", "Tous marqueurs, tous gardiens", "Maîtriser le tir et défendre la cible."]
];

/* Sources */
H4.sources = [
  ["Pascale Jeannin et Yoann Tomaszower", "Atelier de pratique « Hand à 4 et numérique éducatif », parties 1 à 3, AEEPS Nancy-Metz, mis en ligne le 16 février 2025 (chaîne YouTube de l'AEEPS)."],
  ["Pascale Jeannin et Yoann Tomaszower", "Conférence « Hand à 4 et numérique éducatif », parties 1 à 4, AEEPS Nancy-Metz, mise en ligne le 16 février 2025 (chaîne YouTube de l'AEEPS)."],
  ["Pascale Jeannin", "« Le hand à 4, pour viser l'égalité des chances », atelier de pratique handball, parties théorique (1 à 6) et pratique, AEEPS (playlist « Atelier de pratique handball »)."],
  ["Pascale Jeannin et Yoann Tomaszower", "Hand à 4 et numérique éducatif, Approches du Handball n° 158, 2026."],
  ["CEDREPS, L. Testevuide", "Grille d'analyse de la forme de pratique scolaire, fil rouge (2017) ; Testevuide et Ubaldi (2024) pour la FPS pivot."],
  ["Bourbousson et Baron", "Coopér@ction, 2026 : coopération assidue et équitable."],
  ["Maurice Portes", "Modes de jeu Traverseurs, Voleurs, Marqueurs, Gardiens ; du non-porteur au partenaire du porteur de balle."],
  ["Jean-Luc Ubaldi", "Grandes et petites boucles."]
];
H4.applisCitees = "Les intervenants utilisent MultiCompteur, iPTB / PTB+, GribouillisEPS, 1234 EPS et BAM Video Delay. Hand à 4 reprend leurs idées (compteur en pourcentage, saisie possession-tir-but, tracé dans les couloirs, miroir différé) sans en reprendre le code ni les images.";
