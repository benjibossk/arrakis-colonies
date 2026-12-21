# Contributing

Thank you for looking. This is a small, unpaid fan project with no budget. We are looking above all for real artists, designers, modellers and mappers: AI only saves us time and never replaces talented people, and its output here is a placeholder for your work. Issues and pull requests in English or French are welcome. Section française plus bas : [Contribuer (français)](#contribuer-français).

## Before you start

1. Pick an issue, or open one that describes your idea.
2. Comment that you are taking it, so two people do not do the same work.
3. Keep each pull request to one subject, and say how you tested it. "Not tested in game" is an acceptable answer; hiding it is not.

## Workflow

1. Fork the repository.
2. Create a branch named after the subject (`building-atreides-house-1`, `fix-banner-angle`).
3. Commit small, readable changes.
4. Open a pull request: what, why, how tested, whether an AI helped.
5. Nothing is merged without a review.

## Rules about content

These rules keep the project online.

- Submit only work you made, or work whose licence allows redistribution. Give the source, author and licence.
- No film, series or video game images, logos, music, sounds or models. No text copied from the novels.
- No repainted Minecraft or mod textures unless the licence allows it or the author agreed in writing. Start from a blank file.
- No maps or builds downloaded from the internet without the builder's permission.
- No mod jars. Add a link to the official page instead.
- Say when AI produced or helped produce something, and which tool.
- No passwords, IP addresses, player names or personal paths.

By contributing, you agree to publish your work under the licences in the README, and you will be credited under the name you choose.

## Roles and starter tasks

| Role | What is needed |
| --- | --- |
| Builders | MineColonies building plans for the Atreides, Fremen, Corrino and smugglers |
| Texture artists | Original raider and illager skins, replacing derived ones |
| Java developers | NeoForge client rendering (`mods-src/dune-pillards`), performance |
| KubeJS scripters | Events, recipes, reputation, balance |
| Quest writers | FTB Quests chapters, short original texts |
| Translators | English and French, then other languages |
| Testers | Clean installs, multiplayer sessions, clear bug reports |

Starter tasks:

- Follow the install instructions on a clean machine and list every step that fails.
- Proofread one language file in English or French.
- Build one small house for one House, in one material palette, with screenshots.
- Draw one original 64x64 raider skin from a blank file.
- Replace one hard-coded folder path in `tools/` with an argument.
- Check one recipe in game and report whether it works.
- Play 30 minutes with two or more players and send the server tick time and mod list.
- Check one row of the mod list: version, licence, official link.

## Reporting a bug

Give what you did, what you expected, what happened, whether it was single player or a server, and the relevant part of `latest.log`. Remove IP addresses and player names first. Bugs in other mods: reproduce without our scripts before reporting to their author.

## House visual charter

Judge by the picture, not by memory. Reference: film images owned by their rights holders are NOT in this repository; use your own description.

| House | Rules |
| --- | --- |
| Harkonnen | Black dominant. Gold under 5 % (thin brass trim only). Red reserved for the banner. Three shoulder blades. |
| Atreides | Dark green, white hawk. |
| Desert army | Ochre, rust-coloured hawk. |
| Fremen | No shield, no metal armour, nothing shiny. |

Always flagged in review: a visible vanilla armour piece (especially gold boots or leggings) on any House.

For AI-assisted work, use the lore expert described in [ai/README.md](ai/README.md).

---

## Contribuer (français)

Merci de votre intérêt. Petit projet de fans, bénévole. Tickets et pull requests en français ou en anglais.

### Avant de commencer

1. Choisissez un ticket, ou ouvrez-en un qui décrit votre idée.
2. Dites que vous le prenez, pour éviter les doublons.
3. Une pull request = un sujet, avec la façon dont vous avez testé. « Non testé en jeu » est une réponse acceptable ; la cacher non.

### Flux

Fork, branche nommée d'après le sujet, petits commits lisibles, pull request (quoi, pourquoi, test, aide d'une IA ou non), relecture avant fusion.

### Règles de contenu

- Uniquement du travail personnel, ou sous licence permettant la redistribution ; indiquer source, auteur, licence.
- Pas d'images, logos, musiques, sons ou modèles de films, séries ou jeux. Pas de texte copié des romans.
- Pas de textures Minecraft ou de mods repeintes, sauf licence ou accord écrit de l'auteur. Partir d'un fichier vierge.
- Pas de cartes ni de constructions prises sur Internet sans l'accord du constructeur.
- Pas de jar de mod : un lien vers la page officielle.
- Déclarer l'usage d'une IA et l'outil.
- Aucun mot de passe, adresse IP, pseudonyme ou chemin personnel.

En contribuant, vous acceptez de publier sous les licences du README ; vous êtes crédité sous le nom de votre choix.

### Rôles et premières tâches

- Bâtisseurs de plans MineColonies (Atréides, Fremen, Corrino, contrebandiers).
- Texturistes (peaux de pillards et d'illageois originales, à la place des dérivées).
- Développeurs Java (rendu client NeoForge, performance).
- Scripteurs KubeJS (événements, recettes, réputation, équilibrage).
- Auteurs de quêtes FTB (chapitres, textes courts et originaux).
- Traducteurs (anglais et français, puis d'autres).
- Testeurs (installations propres, sessions multijoueur, rapports clairs).

Premières tâches : suivre l'installation sur une machine propre et lister les échecs ; relire un fichier de langue ; construire une petite maison pour une Maison ; dessiner une peau 64x64 de pillard à partir d'un fichier vierge ; remplacer un chemin codé en dur dans `tools/` par un argument ; vérifier une recette en jeu ; jouer 30 minutes à plusieurs et envoyer le temps de tick et la liste de mods ; vérifier une ligne de la liste de mods (version, licence, lien).

### Signaler un bug

Ce que vous avez fait, ce que vous attendiez, ce qui s'est passé, solo ou serveur, et l'extrait utile de `latest.log` (sans IP ni pseudonymes). Pour un autre mod, reproduisez sans nos scripts avant de le signaler à son auteur.

### Charte visuelle des Maisons

- Harkonnen : noir dominant, or sous 5 % (petits filets de laiton), rouge réservé à la bannière, trois lames d'épaule.
- Atréides : vert foncé et faucon blanc.
- Armée du désert : ocre et faucon rouille.
- Fremen : ni bouclier, ni armure de métal, rien de brillant.
- Défaut à signaler d'office : pièce d'armure vanilla visible (surtout bottes ou jambières en or), sur n'importe quelle Maison.
