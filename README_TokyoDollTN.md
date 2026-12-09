# TokyoDollTN — Lancer le site

Suivez simplement ces étapes sur Windows :

1. **Installez Python** si ce n’est pas déjà fait : https://www.python.org/downloads/
2. **Ouvrez le dossier du projet** dans Visual Studio Code.
3. Dans VS Code, ouvrez **Terminal > New Terminal**.
4. Installez les bibliothèques du projet (à faire la première fois) :

   ```powershell
   python -m pip install -r requirements.txt
   ```

5. Construisez la base de connaissances (à faire la première fois, ou après modification des documents) :

   ```powershell
   python build_knowledge.py
   ```

6. Lancez le site :

   ```powershell
   python app.py
   ```

7. Ouvrez votre navigateur à cette adresse :

   **http://127.0.0.1:5000**

**Pour les prochaines utilisations :** ouvrez le dossier dans VS Code, ouvrez un terminal et lancez seulement `python app.py`.

Gardez le terminal ouvert pendant l’utilisation du site. Pour arrêter le site, appuyez sur **Ctrl + C** dans le terminal.

Le fichier `.env` est déjà fourni avec le projet : il n’est pas nécessaire d’en créer un autre.
