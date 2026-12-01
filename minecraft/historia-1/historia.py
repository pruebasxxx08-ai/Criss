"""El Secreto del Bisabuelo — guion y datos de la historia.

python3 historia.py  ->  story.json (lo usan tts.py y el motor 3D) y guion.md

Cada línea: id, escena, quien habla, texto, emoji, cámara, acciones, y si va en el Short.
Cámaras:  close:X  |  low:X  |  two:X:Y  |  wide  |  set:NOMBRE  (tiros fijos definidos en engine.js)
Acciones: walk:X:x,z  run:X:x,z  jump:X  dig:X  hold:X:objeto  shake  explode  bed_move
          trapdoor_open  hatoff:X  lie:X  getup:X  tnt:x,z  push:X:Y  hide:X  show:X
"""
import json, os

PERSONAJES = {
    "bis":    {"nombre": "BISABUELO",     "skin": "bisabuelo", "slim": False},
    "rosa":   {"nombre": "ROSA",          "skin": "rosa",      "slim": True},
    "fed":    {"nombre": "DON FEDERICO",  "skin": "federico",  "slim": False, "tophat": True},
    "leo":    {"nombre": "LEO",           "skin": "leo",       "slim": True},
    "max":    {"nombre": "MAX",           "skin": "max",       "slim": True},
    "blanca": {"nombre": "BLANCA",        "skin": "blanca",    "slim": True},
    "sombra": {"nombre": "???",           "skin": "sombra",    "slim": True},
    "ramon":  {"nombre": "DON RAMÓN",     "skin": "ramon",     "slim": False},
    "abog":   {"nombre": "EL ABOGADO",    "skin": "abogado",   "slim": False},
    "nar":    {"nombre": "",              "skin": None},
    "fx":     {"nombre": "",              "skin": None},
}

# escena: (lugar, luz, {actor: [x, z]})
ESCENAS = {
    "granja1": ("granja", "dia",      {"rosa": [4, 9], "bis": [-2, 5], "fed": [2.5, 16]}),
    "escuela": ("escuela", "dia",     {"rosa": [40, 5], "blanca": [41.6, 5.4], "leo": [37.5, 10], "max": [39.2, 10.6]}),
    "noche":   ("granja", "noche",    {"rosa": [-2.5, 5.5], "sombra": [6, -4]}),
    "cuarto":  ("cuarto", "interior", {"rosa": [0.6, 101.6], "bis": [-1.2, 101.2]}),
    "sotano":  ("sotano", "cueva",    {"rosa": [40.2, 101.4], "bis": [41.8, 100.8]}),
    "mansion": ("mansion", "dia",     {"fed": [-50, 6], "max": [-48.4, 7.6], "leo": [-51.6, 7.6]}),
    "granja2": ("granja", "dia",      {"bis": [-2, 5], "rosa": [0, 5.6], "ramon": [2.5, 17], "blanca": [2.4, 19],
                                       "max": [1, 20], "leo": [2.8, 20.5], "fed": [2, 20], "abog": [3.6, 20.5]}),
    "final":   ("granja", "atardecer", {"bis": [-1, 6], "rosa": [0.4, 6.4], "fed": [-2.6, 6.8], "max": [1.8, 7.4],
                                       "leo": [3, 6.9], "blanca": [-0.2, 8], "ramon": [-3.8, 8.2]}),
    "mina":    ("mina", "oscuro",     {}),
}

L = []
def l(esc, quien, texto, emoji="", cam="", act=(), short=False, solo_short=False, solo_largo=False):
    L.append({"id": len(L) + 1, "escena": esc, "quien": quien, "texto": texto, "emoji": emoji,
              "cam": cam or (f"close:{quien}" if quien not in ("nar", "fx") else "wide"),
              "act": list(act), "short": short or solo_short, "largo": not solo_short})

# ---------------------------------------------------------------- 1. La oferta
l("granja1", "rosa", "¡Bisabuelo! ¡Hay un señor muy raro afuera!", "😨", "set:llegada", ["run:rosa:0,6.2"], short=True)
l("granja1", "fed", "Buenos días, anciano. Vengo a comprar su granja.", "🎩", "set:llegada", ["walk:fed:1.4,9.6"], short=True)
l("granja1", "bis", "¿Mi granja? Aquí solo crecen papas, señor.", "", "close:bis", short=True)
l("granja1", "fed", "Le doy mil esmeraldas. Ahora mismo.", "💎", "close:fed", ["hold:fed:esmeralda"], short=True)
l("granja1", "rosa", "¡¿MIL ESMERALDAS?!", "😱", "close:rosa", ["jump:rosa"], short=True)
l("granja1", "bis", "No. Esta tierra no se vende.", "😤", "low:bis", short=True)
l("granja1", "fed", "Todo se vende, viejo. Y si no me la vende... la va a perder.", "😠", "close:fed", short=True)
l("granja1", "rosa", "Bisabuelo... ¿por qué no aceptaste? Somos pobres.", "🥺", "two:rosa:bis", ["walk:fed:3,28"])
l("granja1", "bis", "Porque hay cosas que valen más que todo el dinero del mundo, Rosa.", "", "close:bis", short=True)

# ---------------------------------------------------------------- 2. La escuela
l("escuela", "leo", "Miren, es la bisnieta del viejo pobre.", "😂", "close:leo", ["walk:leo:39,7.4", "walk:max:40.4,8"])
l("escuela", "max", "Mi papá dice que pronto se van a quedar en la calle.", "", "close:max")
l("escuela", "blanca", "¡Déjenla en paz!", "😡", "close:blanca", ["walk:blanca:40.9,6.4"])
l("escuela", "leo", "Tranquila. Esta noche todo va a cambiar.", "😏", "low:leo")

# ---------------------------------------------------------------- 3. La sombra
l("noche", "rosa", "¿Quién está en el campo de papas a esta hora?", "👀", "close:rosa", short=True)
l("noche", "sombra", "Tiene que estar aquí... la entrada tiene que estar aquí.", "", "set:sombra", ["dig:sombra"], short=True)
l("noche", "rosa", "¡OYE! ¿¡QUIÉN ERES!?", "😠", "two:rosa:sombra", ["walk:rosa:-1,2"], short=True)
l("noche", "rosa", "¡Espera! Se le cayó algo... ¿un reloj de oro?", "⌚", "set:huida",
  ["run:sombra:18,-6", "walk:rosa:5,-3", "hold:rosa:reloj"], short=True)

# ---------------------------------------------------------------- 4. La trampilla
l("cuarto", "rosa", "Bisabuelo, había alguien escarbando en el campo.", "😰", "close:rosa", ["hold:rosa:reloj"], short=True)
l("cuarto", "bis", "Ese reloj... Entonces ya lo sabe.", "😨", "close:bis", ["hold:bis:reloj"], short=True)
l("cuarto", "rosa", "¿Quién? ¿Saber qué?", "", "close:rosa", short=True)
l("cuarto", "bis", "Ayúdame a mover la cama, Rosa. Es hora de que veas lo que escondo.", "", "set:cuarto",
  ["walk:bis:1.3,100.3", "walk:rosa:3.4,100.6", "bed_move"], short=True)
l("cuarto", "rosa", "¿Una trampilla... debajo de tu cama?", "😳", "set:trampilla", ["trapdoor_open"], short=True)
l("cuarto", "nar", "¿Qué había ahí abajo? Mira la historia completa en el canal.", "👇", "set:trampilla", solo_short=True)

# ---------------------------------------------------------------- 5. El sótano
l("sotano", "rosa", "Wow... ¿qué es este lugar?", "🤩", "set:sotano")
l("sotano", "bis", "Hace sesenta años, este sótano era nuestro escondite. Mío... y de Federico.", "", "close:bis")
l("sotano", "rosa", "¿¡Federico!? ¿El millonario?", "😱", "close:rosa", ["jump:rosa"])
l("sotano", "bis", "Éramos mejores amigos. Mineros. Pobres como ratones.", "", "set:cuadro")
l("sotano", "bis", "Un día encontramos, debajo de esta granja, la mina de diamantes más grande del mundo.", "💎", "set:mina_diamantes")
l("sotano", "rosa", "¿Entonces somos ricos?", "🤩", "close:rosa")
l("sotano", "bis", "Escucha bien. La mina está justo debajo del río que le da agua a todo el pueblo.", "", "set:rio")
l("sotano", "bis", "Si alguien la excava, el río se seca... y el pueblo se queda sin agua.", "", "close:bis")
l("sotano", "bis", "Yo quise cerrarla. Federico quería los diamantes. Peleamos... y se fue para siempre.", "💔", "low:bis")
l("sotano", "bis", "Él se hizo millonario. Yo sellé la entrada y me quedé aquí, cuidándola.", "", "set:puerta")
l("sotano", "rosa", "Por eso nunca quisiste vender la granja...", "🥺", "two:rosa:bis")
l("sotano", "bis", "Y este reloj de oro... yo se lo regalé a Federico el día que encontramos la mina.", "⌚", "close:bis", ["hold:bis:reloj"])
l("sotano", "rosa", "Entonces la sombra de anoche era...", "😨", "close:rosa")

# ---------------------------------------------------------------- 6. La mansión
l("mansion", "fed", "¿Y bien, Max? ¿Encontraste la entrada?", "🎩", "set:mansion")
l("mansion", "max", "Sí, papá... está debajo de la cama del viejo.", "😔", "close:max")
l("mansion", "fed", "¡Perfecto! Mañana llevamos la dinamita.", "🧨", "low:fed", ["hold:fed:tnt"])
l("mansion", "leo", "Papá... ¿y el río del pueblo?", "😟", "close:leo")
l("mansion", "fed", "¡No me importa el río! ¡Me importan los diamantes!", "😡", "low:fed", ["shake"])
l("mansion", "max", "Leo... esto está mal. Tenemos que avisarle a Rosa.", "", "two:max:leo", ["walk:fed:-50,-1"])

# ---------------------------------------------------------------- 7. Llega Ramón
l("granja2", "ramon", "¡Tomás, viejo amigo! Vine en cuanto recibí tu carta.", "😄", "set:llegada", ["walk:ramon:1,9"])
l("granja2", "bis", "Ramón... gracias por venir. ¿Lo trajiste?", "", "close:bis")
l("granja2", "ramon", "Aquí está. El papel original. Esta tierra es tuya... y la mina también.", "📜", "close:ramon", ["hold:ramon:papel"])
l("granja2", "blanca", "¡Rosa! ¡Los gemelos vienen corriendo!", "😨", "set:llegada",
  ["run:blanca:2.6,8", "run:max:0.4,10", "run:leo:2.2,10.8"])
l("granja2", "max", "Rosa... perdón. Yo era la sombra. Mi papá me obligó.", "😭", "close:max")
l("granja2", "leo", "Viene para acá con dinamita. ¡Tienen que irse!", "😨", "close:leo")
l("granja2", "rosa", "¿Y por qué nos ayudan?", "", "close:rosa")
l("granja2", "max", "Porque nuestro papá antes era bueno... y queremos que vuelva a serlo.", "", "close:max")

# ---------------------------------------------------------------- 8. La dinamita
l("granja2", "fed", "¡Apártense! Esta granja ahora es mía. Mi abogado tiene los papeles.", "🎩", "set:llegada",
  ["walk:fed:1.2,13", "walk:abog:3.4,13.4"])
l("granja2", "abog", "Según este documento, el señor Federico es el dueño del terreno.", "", "close:abog", ["hold:abog:papel"])
l("granja2", "ramon", "Ese papel es falso. Fui el notario de este pueblo cuarenta años. Este es el verdadero.", "📜", "close:ramon",
  ["walk:ramon:2.4,11.6", "hold:ramon:papel"])
l("granja2", "abog", "Señor Federico... el viejo tiene razón. Este es el bueno.", "😬", "close:abog", ["hold:abog:papel"])
l("granja2", "abog", "Y además dice... que la mitad de su fortuna le pertenece a Tomás.", "😳", "close:abog", ["hold:abog:papel"])
l("granja2", "fed", "¡¿QUÉ?! ¡NO! ¡Si no es mía... no es de nadie!", "😡", "low:fed", ["walk:fed:-5,4.2", "tnt:-6,3.6"])
l("granja2", "rosa", "¡NOOO!", "😱", "close:rosa")
l("granja2", "bis", "¡FEDERICO, CUIDADO!", "", "set:empujon", ["push:bis:fed"])
l("granja2", "fx", "", "💥", "set:explosion", ["explode", "shake"])
l("granja2", "rosa", "¡¡BISABUELO!!", "😭", "close:rosa", ["run:rosa:-2.6,6"])
l("granja2", "bis", "Tranquila... los viejos mineros somos duros.", "😅", "close:bis", ["getup:bis"])
l("granja2", "fed", "Tomás... ¿por qué me salvaste? Yo quise quitarte todo.", "😢", "close:fed", ["getup:fed"])
l("granja2", "bis", "Porque fuiste mi mejor amigo, Federico. Y todavía puedes serlo.", "", "two:bis:fed")
l("granja2", "fed", "Perdóname, viejo... Perdónenme todos.", "😭", "close:fed", ["hatoff:fed"])
l("granja2", "max", "¿Papá?", "🥺", "close:max")
l("granja2", "fed", "Mis hijos tenían razón. Ningún diamante vale más que un amigo.", "❤️", "close:fed", ["hatoff:fed"])

# ---------------------------------------------------------------- 9. Final
l("final", "rosa", "Al final, Don Federico reconstruyó la casa del bisabuelo... más grande que nunca.", "🏡", "set:casa_nueva")
l("final", "rosa", "Y la mina quedó cerrada para siempre. El río siguió corriendo.", "", "set:rio")
l("final", "bis", "¿Ves, Rosa? El verdadero tesoro nunca estuvo debajo de la tierra.", "", "close:bis")
l("final", "rosa", "Estaba aquí arriba... con nosotros.", "❤️", "two:rosa:bis")
l("mina", "nar", "Pero esa noche... muy dentro de la mina... algo abrió los ojos.", "👁️", "set:ojos", ["ojos"])
l("mina", "nar", "¿Quieres la segunda parte? Suscríbete... y ven conmigo al bosque.", "", "set:ojos", ["ojos"])

SHORT_TITULO = "¿QUÉ ESCONDE EL BISABUELO? 😱"
LARGO_TITULO = "EL SECRETO DEL BISABUELO"

if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    json.dump({"personajes": PERSONAJES, "escenas": ESCENAS, "lineas": L,
               "short_titulo": SHORT_TITULO, "largo_titulo": LARGO_TITULO},
              open(os.path.join(here, "story.json"), "w"), ensure_ascii=False, indent=1)
    titulos = {"granja1": "1. La oferta del millonario", "escuela": "2. Los gemelos", "noche": "3. La sombra en el campo",
               "cuarto": "4. Debajo de la cama", "sotano": "5. El sótano secreto", "mansion": "6. El plan de Don Federico",
               "granja2": "7. La dinamita", "final": "8. El verdadero tesoro", "mina": "9. Algo despierta"}
    out = ["# El Secreto del Bisabuelo — Guion", "",
           "Canal: ven conmigo al bosque · Formato: animación 3D de Minecraft, diálogo con el nombre del personaje arriba del texto.", "",
           "**Personajes:** " + ", ".join(f"{p['nombre']} ({k})" for k, p in PERSONAJES.items() if p['skin']), "",
           "**Short (≈1 min):** líneas marcadas con ⭐. Termina en la trampilla, sin revelar qué hay abajo, y manda al video largo.", "",
           "**Video largo:** toda la historia.", ""]
    last = None
    for x in L:
        if x["escena"] != last:
            last = x["escena"]
            out += ["", f"## {titulos[last]}", f"*Lugar: {ESCENAS[last][0]} · luz: {ESCENAS[last][1]}*", ""]
        who = PERSONAJES[x["quien"]]["nombre"] or ("NARRADOR" if x["quien"] == "nar" else "EFECTO")
        star = "⭐ " if x["short"] else ""
        only = " *(solo en el Short)*" if not x["largo"] else ""
        acc = f" — _[{', '.join(x['act'])}]_" if x["act"] else ""
        out.append(f"{x['id']}. {star}**{who}:** {x['texto'] or '(¡BOOM!)'} {x['emoji']}{only}{acc}")
    open(os.path.join(here, "guion.md"), "w").write("\n".join(out) + "\n")
    print(len(L), "líneas")
