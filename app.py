from flask import Flask, render_template, request, jsonify
import os
import traceback
import unicodedata

from dotenv import load_dotenv
from openai import OpenAI

from rag import knowledge_stats, retrieve_context
from flask_cors import CORS

load_dotenv()

# Locally Flask serves the assets from public/static; on Vercel the CDN serves
# the same files from public/**. Both expose them at /static/<filename>.
app = Flask(
    __name__,
    static_folder="public/static",
    static_url_path="/static",
)

_allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "https://tokyodolltn.vercel.app",
    ).split(",")
    if origin.strip()
]
CORS(app, origins=_allowed_origins)


_client = None


def get_client():
    global _client

    api_key = os.getenv("OPENROUTER_API_KEY")
    if not api_key:
        raise RuntimeError(
            "La variable OPENROUTER_API_KEY est absente de la configuration."
        )

    if _client is None:
        _client = OpenAI(
            api_key=api_key,
            base_url="https://openrouter.ai/api/v1",
            timeout=60.0,
            max_retries=2,
        )

    return _client


OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "openrouter/free")

PRODUCTS = [
    {"id":1,"name":"Robe Lolita Étoile","style":"Lolita","price":145,"size":"S, M, L","color":"Rose poudré","desc":"Robe romantique avec jupe évasée, dentelle et nœud délicat.","tag":"Romantique","emoji":"🎀","stock":5},
    {"id":2,"name":"Blouse Jirai Kei Noire","style":"Jirai Kei","price":89,"size":"S, M, L","color":"Noir","desc":"Blouse à rubans et détails froncés, parfaite pour un look jirai kei.","tag":"Best-seller","emoji":"🖤","stock":7},
    {"id":3,"name":"Jupe Plissée Gyaru","style":"Gyaru","price":75,"size":"S, M, L","color":"Caramel","desc":"Jupe plissée courte au style gyaru inspiré des rues de Shibuya.","tag":"Tendance","emoji":"✨","stock":4},
    {"id":4,"name":"Cardigan Mori Kei","style":"Mori Kei","price":110,"size":"M, L, XL","color":"Beige","desc":"Cardigan doux aux tons naturels pour une silhouette inspirée de la forêt.","tag":"Doux","emoji":"🍃","stock":6},
    {"id":5,"name":"Top Decora Pop","style":"Decora","price":62,"size":"S, M, L","color":"Multicolore","desc":"Top coloré à superposer avec accessoires et motifs ludiques.","tag":"Coloré","emoji":"🌈","stock":8},
    {"id":6,"name":"Veste Visual Kei","style":"Visual Kei","price":169,"size":"M, L, XL","color":"Noir / argent","desc":"Veste structurée avec détails métallisés pour un look théâtral.","tag":"Statement","emoji":"⚡","stock":3},
    {"id":7,"name":"Robe Hime Gyaru","style":"Hime Gyaru","price":158,"size":"S, M, L","color":"Ivoire","desc":"Robe élégante avec volants et détails délicats, esprit princesse.","tag":"Élégant","emoji":"👑","stock":2},
    {"id":8,"name":"Pantalon Harajuku Mix","style":"Harajuku","price":95,"size":"S, M, L, XL","color":"Lavande","desc":"Pantalon ample pour composer une tenue Harajuku personnelle.","tag":"Original","emoji":"💜","stock":9},
    {"id":9,"name":"Chemise Dark Academia JP","style":"Dark Academia","price":98,"size":"S, M, L","color":"Crème","desc":"Chemise à col travaillé, facile à associer avec une jupe ou un pantalon.","tag":"Classique","emoji":"📚","stock":5},
    {"id":10,"name":"Jupe Sailor Seifuku","style":"Seifuku","price":69,"size":"S, M, L","color":"Marine","desc":"Jupe plissée inspirée des uniformes scolaires japonais, à porter comme pièce mode.","tag":"Iconique","emoji":"⚓","stock":10},
    {"id":11,"name":"Robe Wa Lolita","style":"Wa Lolita","price":175,"size":"S, M, L","color":"Rouge / noir","desc":"Silhouette Lolita avec motifs et inspirations textiles japonaises.","tag":"Édition spéciale","emoji":"🌸","stock":2},
    {"id":12,"name":"Top Fairy Kei Pastel","style":"Fairy Kei","price":72,"size":"S, M, L","color":"Pastel","desc":"Top pastel aux détails doux, inspiré de l'esthétique kawaii des années 80.","tag":"Kawaii","emoji":"🦄","stock":6},
    {"id":13,"name":"Gilet Visual Punk","style":"Punk japonais","price":125,"size":"M, L, XL","color":"Noir","desc":"Gilet à détails contrastés pour une tenue punk japonaise.","tag":"Audacieux","emoji":"🧷","stock":4},
    {"id":14,"name":"Robe Otome Kei","style":"Otome Kei","price":139,"size":"S, M, L","color":"Bleu ciel","desc":"Robe féminine et vintage aux lignes douces et raffinées.","tag":"Vintage","emoji":"🫖","stock":3},
    {"id":15,"name":"Sweat Yami Kawaii","style":"Yami Kawaii","price":92,"size":"S, M, L, XL","color":"Rose / noir","desc":"Sweat graphique qui mélange douceur pastel et accents sombres.","tag":"Contraste","emoji":"🩷","stock":7},
    {"id":16,"name":"Jupe Kogal","style":"Kogal","price":78,"size":"S, M, L","color":"Gris","desc":"Jupe plissée à carreaux pour une interprétation moderne du style kogal.","tag":"Street","emoji":"🩶","stock":5},
    {"id":17,"name":"Blouse Classic Lolita","style":"Lolita","price":105,"size":"S, M, L","color":"Blanc","desc":"Blouse à col et manches délicats, idéale avec une jupe Lolita.","tag":"Essentiel","emoji":"🤍","stock":8},
    {"id":18,"name":"Accessoires Gyaru Set","style":"Gyaru","price":49,"size":"Taille unique","color":"Doré","desc":"Petit set d'accessoires pour compléter une tenue gyaru.","tag":"Accessoire","emoji":"💎","stock":12},
    {"id":19,"name":"Sac Jirai Kei Cœur","style":"Jirai Kei","price":84,"size":"Taille unique","color":"Noir / rose","desc":"Sac compact avec détails en forme de cœur et finitions brillantes.","tag":"Accessoire","emoji":"👜","stock":4},
    {"id":20,"name":"Cardigan Yume Kawaii","style":"Yume Kawaii","price":115,"size":"S, M, L","color":"Menthe","desc":"Cardigan pastel inspiré d'un univers doux et rêveur.","tag":"Pastel","emoji":"☁️","stock":6},
]


GUIDE = {
 "lolita":"Le style **Lolita** est une mode japonaise inspirée notamment de l'élégance victorienne et rococo. On reconnaît souvent les jupes volumineuses, les blouses, la dentelle et les accessoires. Il existe plusieurs variantes : Sweet, Gothic, Classic et Wa Lolita.",
 "jirai kei":"Le **Jirai Kei** mélange souvent des tons sombres et des détails doux ou romantiques : rubans, volants, nœuds et silhouettes travaillées. Le noir, le rose et le bordeaux sont fréquents.",
 "gyaru":"Le **Gyaru** est une mode japonaise expressive et affirmée. Il existe plusieurs sous-styles, avec des vêtements marquants, des accessoires et des associations audacieuses.",
 "mori kei":"Le **Mori Kei** s'inspire d'une esthétique naturelle et forestière : superpositions, matières douces, dentelle discrète et couleurs terreuses.",
 "decora":"Le **Decora** mise sur les couleurs vives, les motifs ludiques et les accessoires accumulés. L'idée est de créer un look joyeux et très personnel.",
 "visual kei":"Le **Visual Kei** est une esthétique liée à la scène musicale japonaise, avec des silhouettes théâtrales, des contrastes, des accessoires forts et parfois une inspiration punk ou gothique.",
 "fairy kei":"Le **Fairy Kei** utilise des couleurs pastel, des références rétro et une ambiance douce et rêveuse.",
 "harajuku":"**Harajuku** désigne un quartier de Tokyo associé à de nombreuses expressions de mode de rue. Ce n'est pas un seul style : on y trouve des looks très différents et créatifs.",
 "yami kawaii":"Le **Yami Kawaii** associe des éléments kawaii à une palette ou des motifs plus sombres. Les interprétations varient beaucoup.",
 "hime gyaru":"Le **Hime Gyaru** est une variante du Gyaru à l'esthétique princesse : robes décorées, volants, accessoires élégants et détails romantiques."
}

DOLLGUIDE_STYLE = """
Tu tutoies la personne et tu parles avec chaleur, simplicité et enthousiasme.
Ne te présente jamais comme un agent, un assistant ou un modèle : tu es DollGuide.
Évite les formules robotiques comme « En tant que... » ou « Je n'ai pas accès... ».
Réponds de façon concise, avec des phrases courtes et naturelles. Commence
directement par la réponse, sans préambule inutile. Utilise du markdown simple
(gras, listes courtes, petits tableaux) quand cela rend la réponse plus claire,
sans transformer chaque réponse en rapport. Termine par une question courte ou
une proposition concrète quand c'est utile.
""".strip()


def call_grok(agent_name, instructions, message, context=""):
    """Appelle OpenRouter via l’API compatible OpenAI."""
    response = get_client().chat.completions.create(
        model=OPENROUTER_MODEL,
        messages=[
            {
                "role": "system",
                "content": f"""
Tu es DollGuide, la conseillère J-Fashion de TokyoDollTN.
Rôle interne : {agent_name}.

{DOLLGUIDE_STYLE}

{instructions}

Informations disponibles :
{context}
""".strip(),
            },
            {
                "role": "user",
                "content": message,
            },
        ],
    )

    answer = response.choices[0].message.content
    if not answer:
        raise RuntimeError("Le modèle a renvoyé une réponse vide.")
    return answer.strip()


def get_style_guide(message):
    """Retourne les extraits du guide correspondant aux styles cités."""
    normalized = message.casefold()
    matches = [
        description
        for style, description in GUIDE.items()
        if style in normalized
    ]
    return "\n".join(matches)


def agent_expliqueur(message):
    knowledge = retrieve_context(message)
    guide = get_style_guide(message)

    context_parts = []
    if knowledge:
        context_parts.append("Base de connaissances RAG :\n" + knowledge)
    if guide:
        context_parts.append("Guide des styles :\n" + guide)

    return call_grok(
        agent_name="Agent Expliqueur",
        instructions="""
Tu es spécialiste de la J-Fashion.

Réponds aux questions sur les styles de mode japonaise.
Appuie-toi en priorité sur la base de connaissances et le guide fournis dans
le contexte. Quand des extraits sont présents, ne dis jamais que tu n'as pas
accès aux documents. Si le contexte est vide ou ne contient pas la réponse,
réponds à partir de tes connaissances générales et précise-le brièvement.
Ne présente jamais une supposition comme un fait.
Réponds en français.
""",
        message=message,
        context="\n\n".join(context_parts)
        or "Aucun extrait spécifique trouvé. Utilise le guide des styles "
        "et tes connaissances générales.",
    )


def agent_conseiller(message, explanation=""):
    knowledge = retrieve_context(message)

    catalogue = "\n".join(
        f"{p['name']} | Style: {p['style']} | Prix: {p['price']} DT | "
        f"Tailles: {p['size']} | Couleur: {p['color']} | "
        f"Stock: {p['stock']} | Description: {p['desc']}"
        for p in PRODUCTS
    )

    style_guide = get_style_guide(message)

    return call_grok(
        agent_name="Agent Conseiller",
        instructions="""
Tu es conseiller de vente de TokyoDollTN.

Comprends les préférences du client à partir de sa demande, des informations
RAG et du guide des styles. Recommande uniquement les articles du catalogue
fourni. N'invente jamais un produit, un prix, une taille, une couleur ou un stock.
Si aucun article ne correspond, dis-le honnêtement. Les prix sont en DT.
Réponds en français.
""",
        message=message,
        context=f"""
Informations RAG :
{knowledge or "Aucun document RAG pertinent récupéré."}

Guide des styles :
{style_guide or "Aucun style précis du guide n'a été détecté."}

Explication de l'Agent Expliqueur :
{explanation or "Aucune explication préalable."}

Catalogue officiel :
{catalogue}
""",
    )


def agent_controleur(message, draft):
    catalogue = "\n".join(
        f"{p['name']} | Prix: {p['price']} DT | Stock: {p['stock']} | "
        f"Tailles: {p['size']} | Couleur: {p['color']}"
        for p in PRODUCTS
    )

    return call_grok(
        agent_name="Agent Contrôleur",
        instructions="""
Tu es le contrôleur qualité de TokyoDollTN.

Vérifie la réponse proposée uniquement à l'aide du catalogue officiel.
Corrige les noms de produits, prix, tailles, couleurs et stocks inexacts.
Ne modifie pas inutilement les conseils de style. Si une information n'est
pas présente dans le catalogue, indique qu'elle doit être confirmée par la
boutique. N'invente aucune information. Réponds uniquement en français.
""",
        message=f"""
Question du client :
{message}

Réponse à vérifier :
{draft}
""",
        context=f"Catalogue officiel :\n{catalogue}",
    )


def is_product_question(message):
    """Détection simple des demandes liées au catalogue et à l'achat."""
    normalized = unicodedata.normalize("NFKD", message.casefold())
    normalized = "".join(
        char for char in normalized if not unicodedata.combining(char)
    )

    keywords = (
        "produit", "acheter", "achat", "prix", "combien", "article",
        "robe", "jupe", "blouse", "cardigan", "pantalon", "veste",
        "taille", "stock", "disponible", "dispo", "conseil",
        "recommande", "catalogue", "commande", "dt",
    )
    return any(word in normalized for word in keywords)


def dollguide_orchestrator(message):
    # L'agent expliqueur fournit le contexte de style.
    explanation = agent_expliqueur(message)

    if not is_product_question(message):
        return explanation

    # Pour une demande commerciale, les deux agents suivants interviennent.
    draft = agent_conseiller(message, explanation)
    return agent_controleur(message, draft)


def answer_bot(message):
    try:
        print("DollGuide : traitement de la demande...")
        result = dollguide_orchestrator(message)
        print("DollGuide : réponse générée.")
        return result
    except Exception as exc:
        print("\n========== ERREUR DOLLGUIDE ==========")
        print("Erreur :", repr(exc))
        traceback.print_exc()
        print("=====================================\n")

        # Message explicite pour les erreurs de configuration courantes.
        if "OPENROUTER_API_KEY" in str(exc):
            return (
                "Configuration manquante : ajoute OPENROUTER_API_KEY dans les "
                "variables d'environnement (Vercel ou fichier .env local), "
                "puis redémarre l'application."
            )
        return "Désolé, une erreur technique est survenue. Vérifie le terminal."


@app.route("/", methods=["GET"])
def home():
    return render_template("index.html", products=PRODUCTS)


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"reply": "Requête JSON invalide."}), 400

    message = str(data.get("message", "")).strip()[:500]

    if not message:
        return jsonify({"reply": "Écris une question pour commencer."}), 400

    return jsonify({"reply": answer_bot(message)})


@app.route("/api/health", methods=["GET"])
def health():
    """Diagnostic endpoint: confirms the app, model and knowledge are available."""
    stats = knowledge_stats()
    return jsonify(
        {
            "ok": True,
            "model": OPENROUTER_MODEL,
            "api_key_configured": bool(os.getenv("OPENROUTER_API_KEY")),
            "knowledge_chunks": stats["chunks"],
            "knowledge_sources": stats["sources"],
        }
    )


if __name__ == "__main__":
    debug_mode = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(
        host=os.getenv("FLASK_HOST", "127.0.0.1"),
        port=int(os.getenv("FLASK_PORT", "5000")),
        debug=debug_mode,
    )
