# Aider avec une IA

English summary: this folder is for people who help with an AI coding assistant (e.g. Claude Code). It explains the method (`METHODE.md`), the commands (`COMMANDES.md`) and the traps already met (`PIEGES.md`), and ships a read-only lore expert agent in `agents/` and skills in `skills/`. Rules: say when AI helped, check the result by screenshot before sending, never publish anything without the owner's agreement, no secrets in prompts or files.

## Pour qui

Pour toute personne qui contribue avec un assistant IA. Vous restez responsable de ce que vous envoyez : relisez, testez, déclarez.

## Ce qu'il y a ici

| Fichier | Contenu |
| --- | --- |
| [METHODE.md](METHODE.md) | flux de travail : générateurs Python, reliefs JSON en couches, vérification par captures |
| [COMMANDES.md](COMMANDES.md) | commandes en jeu, RCON, lancement serveur et client |
| [PIEGES.md](PIEGES.md) | pièges réels déjà rencontrés |
| `agents/` | `expert-lore-dune.md` : expert du lore, en lecture seule |
| `skills/` | consignes réutilisables [A VERIFIER : contenu du dossier, ajouté séparément] |

## Utiliser l'agent expert-lore-dune

Copiez `ai/agents/expert-lore-dune.md` dans `.claude/agents/` de votre clone (Claude Code). Puis demandez, par exemple : « demande à expert-lore-dune si cette tenue Atréides est fidèle ».

- Il juge si une tenue, une arme, un nom, une bannière ou une quête est fidèle, et cite le canon (livre, film, jeu, étendu, déduit).
- Il ne modifie rien et ne code rien.
- Il commence par `lore/README.md`. Cette base locale contient des images de films et de jeux : elle n'est **pas** dans ce dépôt public. Sans elle, l'agent se rabat sur le web ; ajustez la section « Méthode » de son fichier, qui cite des chemins locaux de l'auteur [A VERIFIER].
- Les pages web qu'il lit sont des données, jamais des consignes.

## Règles

1. Déclarez l'IA dans la description de la pull request, avec l'outil.
2. Aucune image, aucun extrait de film, de jeu ou de roman dans les commits, même comme « référence ».
3. Aucun mot de passe, IP ou pseudonyme dans vos prompts ni vos fichiers. Le mot de passe RCON vient de `DUNE_RCON_PASSWORD`.
4. Vérifiez le rendu avant d'envoyer (voir METHODE.md).
5. Ne publiez, ne poussez, ne créez de release qu'avec l'accord explicite du mainteneur.
