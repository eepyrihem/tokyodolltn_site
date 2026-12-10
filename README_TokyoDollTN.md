# TokyoDollTN — lancer et déployer le site

## 1. Lancer le site en local (Windows)

1. **Installe Python 3.12 ou plus récent** : https://www.python.org/downloads/
2. **Ouvre le dossier du projet** dans Visual Studio Code.
3. Dans VS Code, ouvre **Terminal > New Terminal**.
4. Crée et active un environnement virtuel (une seule fois) :

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```

5. Installe les bibliothèques :

   ```powershell
   python -m pip install -r requirements.txt
   ```

6. Crée un fichier `.env` à partir de `.env.example` et mets ta clé OpenRouter :

   ```powershell
   Copy-Item .env.example .env
   ```

   ```env
   OPENROUTER_API_KEY=sk-or-v1-...
   OPENROUTER_MODEL=openrouter/free
   ```

7. Lance le site :

   ```powershell
   python app.py
   ```

8. Ouvre **http://127.0.0.1:5000**

Pour les prochaines utilisations : active l'environnement virtuel puis lance
seulement `python app.py`.

## 2. Comment fonctionne la base de connaissances

Les connaissances sont dans `knowledge/*.md`. Elles sont lues **directement
par l'application**, sans ChromaDB, sans modèle d'embedding et sans base de
données. `rag.py` découpe les fichiers en sections et sélectionne les passages
les plus pertinents avec un score de mots-clés.

- Aucun index à reconstruire après une modification.
- `python build_knowledge.py` reste disponible pour **vérifier** les fichiers
  et afficher les sections détectées.
- Le site ne stocke ni comptes, ni historique de chat, ni données persistantes.
  C'est pour cela qu'aucune base PostgreSQL n'est nécessaire sur Vercel.

## 3. Déployer sur Vercel (plan Hobby)

1. Pousse le projet sur GitHub.
2. Va sur https://vercel.com/new et importe le dépôt.
3. Dans **Settings → Environment Variables**, ajoute :
   - `OPENROUTER_API_KEY` : ta clé OpenRouter (obligatoire)
   - `OPENROUTER_MODEL` : par exemple `openrouter/free` (optionnel)
   - `ALLOWED_ORIGINS` : domaines autorisés, séparés par des virgules
     (optionnel, `https://tokyodolltn.vercel.app` par défaut)
4. Clique sur **Deploy**. Aucune commande de build n'est nécessaire.

Vercel détecte `app.py` et son objet `app`. Les fichiers de `public/**` sont
servis par le CDN, et `knowledge/**` est inclus dans la fonction via
`vercel.json`.

### Vérifier le déploiement

- `https://ton-domaine.vercel.app/api/health` doit renvoyer `"ok": true`, le
  modèle utilisé et le nombre de sections de connaissances chargées.
- Le chat du site doit répondre.

### Modifier les connaissances

Modifie `knowledge/*.md`, puis commit et push : Vercel redéploie
automatiquement. En local, redémarre `python app.py`.

## 4. Points importants

- Le plan Hobby de Vercel est prévu pour les projets personnels et
  non commerciaux.
- Le serveur doit pouvoir joindre OpenRouter : aucun modèle local (Ollama,
  Hugging Face local, etc.) ne fonctionnera sur Vercel.
- Les fichiers `chroma_db/` et `__pycache__/` ne sont plus suivis par Git.
  Tu peux supprimer `chroma_db/` de ton disque, il n'est plus utilisé.
- Si tu ajoutes plus tard un historique de chat ou des comptes utilisateurs,
  il faudra une base externe (par exemple Supabase/PostgreSQL).
