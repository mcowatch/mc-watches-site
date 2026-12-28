# Portefeuilles et coffrets : photos et vidéos

Le site suit ces dossiers tout seul.

| Dossier | Sur le site |
|---|---|
| `wallets/BLACK`, `wallets/BROWN`, ... | une couleur de portefeuille par dossier |
| `wallets/ALL COLOURS` | facultatif : les premières photos, avant le choix d'une couleur |
| `box/ROUGE`, `box/NOIR`, ... | un coffret par dossier, avec le nom du dossier |
| `box + watch`, `wallets + watch`, `wallet + box + watch` | les photos des trois packs, page « Packs cadeaux ». Un dossier par couleur (`BLACK` et `BROWN`) = un bouton de couleur. Pour une autre couleur : `couleursPacks` dans `data.js` |
| `wallets/VIDEOS`, `box/VIDEOS` | les vidéos, sous les produits |

**Ajouter** : ouvrez `wallets` ou `box`, **Add file**, **Upload files**, puis glissez vos photos, ou un dossier entier pour une nouvelle couleur ou un nouveau coffret. Bouton vert **Commit changes**.

**Enlever** : ouvrez la photo, menu **...**, **Delete file**. Pour tout un dossier : ouvrez-le, menu **...**, **Delete directory**.

Le site se met à jour en quelques minutes. Un dossier sans photo n'apparaît pas.

- Couleurs en français ou en anglais : `BLUE` et `BLEU` donnent « Bleu ».
- Photos : JPG, PNG, WEBP ou HEIC, 25 Mo maximum, en vertical. Pas de DNG. Elles s'affichent dans l'ordre des noms.
- Vidéos : MP4 ou MOV, 25 Mo maximum. Le son est retiré.
- Tous les coffrets ont le même prix, et tous les portefeuilles aussi (`data.js`).
- Le dossier « a verifier » n'est pas montré sur le site.
- Uniquement les produits sans marque que le client recevra : ce dossier est public.
