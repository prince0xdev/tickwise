# Données de base

[English](sample-data.md) | Français

La branche `demo` contient un dossier `data/`. Ce sont des données inventées, dans des fichiers JSON que tu peux changer. `pnpm demo` les charge dans le serveur de test, qui calcule tous les chiffres à partir d'elles.

Pour charger un autre dossier : `pnpm dev:api --donnees mon-dossier`.

## Les dates

Elles sont relatives, donc les données restent récentes. Chaque ligne d'activité ou de session a l'une de ces deux formes :

- `"days_ago": 3, "start": "09:15"` : il y a trois jours, à 9 h 15 dans le fuseau de `settings.json` ;
- `"minutes_ago": 90` : il y a une heure et demie. Aujourd'hui utilise cette forme, pour ne jamais être vide.

## Les fichiers

Tous sont facultatifs.

| Fichier | Contenu |
| --- | --- |
| `settings.json` | Réglages du compte, comme dans le contrat : `timezone`, `idle_timeout_minutes`… |
| `projects.json` | `name`, et au choix `color`, `hourly_rate`, `repository` |
| `activity.json` | Ton travail, un bloc par ligne |
| `ai-sessions.json` | Les sessions des agents |
| `goals.json` | Les objectifs, comme dans le contrat, avec `projects` pour des noms de projets |
| `team.json` | L'équipe, les projets partagés, le budget et la journée type de chaque membre |

**Un bloc d'activité** demande `project`, `file` et `minutes`. Il accepte `branch`, `language`, `editor`, `machine`, `category`, `human_lines`, `ai_lines` et `unknown_lines`. Il devient un heartbeat toutes les deux minutes, sous la forme exacte que l'extension envoie. Deux blocs séparés de moins de 15 minutes sont comptés comme un seul travail continu.

**Une session d'agent** demande `tool` et `project`. Elle accepte `minutes`, `branch`, `model`, `cost_usd`, `lines` et `tokens`. Sans `minutes`, elle est encore en cours. Une session ne connaît ni ses fichiers ni ses langages : le temps des agents est donc à zéro dans ces deux répartitions.

## Pour l'API Laravel

Un seeder peut lire les mêmes fichiers. `tools/seed.mjs` montre la conversion en heartbeats et en sessions, et `tools/seed.test.mjs` donne des résultats attendus.

Les identifiants sont stables d'un lancement à l'autre. Les dates, elles, suivent le jour du lancement : vide la base avant de relancer un seeder.

## Tenir la branche à jour

`demo` reçoit `main` par fusion, toute seule, à chaque envoi sur `main`. Elle n'est jamais fusionnée dans `main`.

```bash
git switch demo
git merge main
git push
```
