// Mazo inicial. Cada palabra: carácter, pinyin de diccionario, emoji y sus usos.
// Un uso es [significado, frase, traducción, número]. Van del más común al menos común. El número solo se escribe si no coincide con el puesto: es el de su tarjeta (s~id~número) y no se cambia nunca.
// Las frases y traducciones las escribió Claude.
const MAZO = [
  ["你好", "nǐ hǎo", "👋", ["hola", "你好，我是学生。", "Hola, soy estudiante."]],
  ["我", "wǒ", "", ["yo", "我喝茶。", "Yo bebo té."]],
  ["你", "nǐ", "", ["tú", "你是谁？", "¿Quién eres tú?"]],
  ["是", "shì", "", ["ser", "他是老师。", "Él es profesor."]],
  ["喝", "hē", "🥤", ["beber", "你喝什么？", "¿Qué bebes?"]],
  ["茶", "chá", "🍵", ["té", "我喜欢喝茶。", "Me gusta beber té."]],
  ["妈妈", "mā ma", "👩", ["mamá", "妈妈在家。", "Mamá está en casa."]],
  ["人", "rén", "🧍", ["persona", "这里人很多。", "Aquí hay mucha gente."]],
  ["买", "mǎi", "🛒", ["comprar", "我想买书。", "Quiero comprar un libro."]],
  ["书", "shū", "📖", ["libro", "这是我的书。", "Este es mi libro."]],
  ["谢谢", "xiè xie", "🙏", ["gracias", "谢谢你的茶。", "Gracias por el té."]],
  ["水", "shuǐ", "💧", ["agua", "请给我一杯水。", "Dame un vaso de agua, por favor."]],
  ["吃", "chī", "🥢", ["comer", "你想吃什么？", "¿Qué quieres comer?"]],
  ["中国", "zhōng guó", "🇨🇳", ["China", "我想去中国。", "Quiero ir a China."]],
  ["去", "qù", "🚶", ["ir", "你去哪儿？", "¿Adónde vas?"]],
  ["马", "mǎ", "🐴", ["caballo", "这是一匹马。", "Este es un caballo."]],
  ["打", "dǎ", "",
    ["llamar por teléfono", "我给妈妈打电话。", "Llamo por teléfono a mi mamá."],
    ["jugar con las manos a un deporte de pelota", "他喜欢打篮球。", "A él le gusta jugar baloncesto."],
    ["golpear", "不要打人！", "¡No golpees a la gente!"]],
  ["老师", "lǎo shī", "🧑‍🏫", ["profesor, profesora", "老师，早上好！", "¡Buenos días, profe!"]],
  ["咖啡", "kā fēi", "☕", ["café", "我不喝咖啡。", "No bebo café."]],
  ["朋友", "péng you", "🧑‍🤝‍🧑", ["amigo, amiga", "他是我的朋友。", "Él es mi amigo."]],
  ["家", "jiā", "🏠", ["casa, hogar", "我在家。", "Estoy en casa."], ["familia", "你家有几个人？", "¿Cuántos son en tu familia?"]],
  ["再见", "zài jiàn", "👋", ["adiós", "明天见，再见！", "¡Hasta mañana, adiós!"]],
  ["想", "xiǎng", "💭",
    ["querer hacer algo", "我想喝水。", "Quiero beber agua."],
    ["pensar", "你在想什么？", "¿En qué piensas?", 2],
    ["extrañar a alguien", "我很想你。", "Te extraño mucho.", 1]],
  ["八", "bā", "8️⃣", ["ocho", "现在八点。", "Son las ocho."]],
  ["七", "qī", "7️⃣", ["siete", "一个星期有七天。", "Una semana tiene siete días."]],
  ["问", "wèn", "❓", ["preguntar", "我想问老师一个问题。", "Quiero hacerle una pregunta al profesor."]],
  ["卖", "mài", "🏷️", ["vender", "这儿卖水果。", "Aquí venden fruta."]],
  ["学习", "xué xí", "✏️", ["estudiar, aprender", "我在学习汉语。", "Estoy estudiando chino."]],
  ["会", "huì", "", ["probabilidad futura: va a...", "明天会下雨。", "Mañana va a llover.", 1], ["saber hacer algo", "我会说汉语。", "Sé hablar chino.", 0]],
  ["开", "kāi", "",
    ["abrir", "请开门。", "Abre la puerta, por favor."],
    ["conducir, manejar", "他会开车。", "Él sabe conducir."],
    ["encender", "请开灯。", "Enciende la luz, por favor."]],
  ["今天", "jīn tiān", "📅", ["hoy", "今天很冷。", "Hoy hace mucho frío."]],
  ["明天", "míng tiān", "🌅", ["mañana, el día siguiente", "明天我去北京。", "Mañana voy a Pekín."]],
  ["山", "shān", "⛰️", ["montaña", "那座山很高。", "Esa montaña es muy alta."]],
  ["多少", "duō shao", "", ["cuánto", "这个多少钱？", "¿Cuánto cuesta esto?"]],
  ["喜欢", "xǐ huan", "💛", ["gustar", "我喜欢这本书。", "Me gusta este libro."]],
  ["学生", "xué sheng", "🎒", ["estudiante", "她是学生。", "Ella es estudiante."]],
  ["学校", "xué xiào", "🏫", ["escuela", "学校很大。", "La escuela es muy grande."]],
  ["东西", "dōng xi", "📦", ["cosa", "我去买东西。", "Voy a comprar cosas."]],
  ["点", "diǎn", "🕒", ["hora (del reloj)", "现在三点。", "Son las tres."], ["un poco (va tras 一)", "我会说一点儿汉语。", "Sé hablar un poco de chino.", 2], ["pedir comida", "你想点什么菜？", "¿Qué plato quieres pedir?", 1]],
  ["吻", "wěn", "💋", ["besar, beso", "他吻了她。", "Él la besó."]],
];

// Palabras gramaticales: no se traducen, se practican como patrón en frases con hueco.
// Un uso es { es: función, patron, frases: [[frase con □, traducción], ...], opciones }.
const GRAMATICA = [
  ["的", "de", [
    { es: "une al dueño o la descripción con la cosa", patron: "A 的 B", opciones: "的 了 吗 在", frases: [["这是我□水。", "Esta es mi agua."], ["这是她□钱。", "Este es su dinero, el de ella."], ["他□名字是什么？", "¿Cuál es el nombre de él?"], ["这是你□名字吗？", "¿Este es tu nombre?"], ["这是我□书。", "Este es mi libro."], ["她是我妈妈□朋友。", "Ella es amiga de mi mamá."], ["红色□杯子很漂亮。", "El vaso rojo es bonito."]] },
    { es: "convierte una acción en descripción: el que..., lo que...", patron: "verbo 的 cosa", opciones: "的 了 得 吗", frases: [["我找□人不在这里。", "La persona que busco no está aquí."], ["这是他给我□钱。", "Este es el dinero que me dio."], ["你要□水在这里。", "El agua que querías está aquí."], ["给我水□人是她。", "La que me dio agua es ella."], ["我买□书很贵。", "El libro que compré es caro."], ["他做□菜很好吃。", "La comida que él prepara es deliciosa."], ["说话□人是谁？", "¿Quién es la persona que habla?"]] },
    { es: "destaca cuándo, dónde o cómo pasó algo", patron: "是 ... 的", opciones: "的 了 过 着", frases: [["他是怎么来□？", "¿Cómo vino?"], ["你是怎么知道□？", "¿Cómo te enteraste?"], ["你们是怎么找到我□？", "¿Cómo me encontraron?"], ["钱是在这里找到□。", "Fue aquí donde encontraron el dinero."], ["我是昨天来□。", "Fue ayer cuando vine."], ["他是坐飞机去□。", "Él fue en avión."], ["这本书是在北京买□。", "Este libro fue comprado en Pekín."]] }]],
  ["吗", "ma", [
    { es: "convierte una afirmación en pregunta de sí o no", patron: "frase 吗？", opciones: "吗 呢 得 了", frases: [["这是水□？", "¿Esto es agua?"], ["这是你的□？", "¿Esto es tuyo?"], ["他叫这个名字□？", "¿Él se llama así?"], ["他在厕所□？", "¿Él está en el baño?"], ["你是学生□？", "¿Eres estudiante?"], ["你喜欢喝茶□？", "¿Te gusta beber té?"], ["他今天来□？", "¿Viene hoy?"]] }]],
  ["不", "bù", [
    { es: "niega lo que algo es, hábitos, gustos, futuro y cualidades", patron: "不 + verbo", opciones: "不 没 别 吗", frases: [["这个□是水。", "Esto no es agua."], ["我□叫这个名字。", "Yo no me llamo así."], ["这□是我的。", "Esto no es mío."], ["这个名字□好。", "Este nombre no es bueno."], ["我□喝咖啡。", "No bebo café."], ["他□是老师。", "Él no es profesor."], ["今天□冷。", "Hoy no hace frío."]] }]],
  ["没", "méi", [
    { es: "niega 有 y lo que no llegó a pasar", patron: "没 + 有 / verbo", opciones: "没 不 别 了", frases: [["我们□有水。", "No tenemos agua."], ["他还□到。", "Todavía no ha llegado."], ["我□听懂。", "No entendí."], ["我□看到他。", "No lo vi."], ["我□有钱。", "No tengo dinero."], ["他昨天□来。", "Ayer él no vino."], ["我还□吃饭。", "Todavía no he comido."]] }]],
  ["了", "le", [
    { es: "marca que la acción se completó", patron: "verbo 了 + cosa", opciones: "了 的 着 吗", frases: [["他给□我一点儿钱。", "Me dio un poco de dinero."], ["你给□他多少钱？", "¿Cuánto dinero le diste?"], ["他去□厕所。", "Fue al baño."], ["我给□他一点儿水。", "Le di un poco de agua."], ["我买□三本书。", "Compré tres libros."], ["他喝□一杯茶。", "Se bebió una taza de té."], ["她写□两个字。", "Ella escribió dos caracteres."]] },
    { es: "marca un cambio: ahora la situación es otra", patron: "frase + 了", opciones: "了 的 过 得", frases: [["我现在懂□。", "Ahora ya entiendo."], ["没有水□。", "Ya no hay agua."], ["他不在这里□。", "Él ya no está aquí."], ["她现在叫这个名字□。", "Ahora ella se llama así."], ["天冷□。", "Ya empezó a hacer frío."], ["我不想去□。", "Ya no quiero ir."], ["他是大学生□。", "Ahora ya es universitario."]] }]],
  ["在", "zài", [
    { es: "dice dónde está algo o dónde pasa", patron: "在 + lugar", opciones: "在 是 有 从", frases: [["厕所□哪里？", "¿Dónde está el baño?"], ["你□哪里？", "¿Dónde estás?"], ["他□厕所。", "Está en el baño."], ["我的钱□哪里？", "¿Dónde está mi dinero?"], ["妈妈□家。", "Mamá está en casa."], ["我□学校学习。", "Estudio en la escuela."], ["书□桌子上。", "El libro está sobre la mesa."]] },
    { es: "acción en curso: estar haciendo", patron: "在 + verbo", opciones: "在 是 了 有", frases: [["你□说什么？", "¿Qué estás diciendo?"], ["我□听。", "Estoy escuchando."], ["你□听什么？", "¿Qué estás escuchando?"], ["她□听吗？", "¿Ella está escuchando?"], ["他□睡觉。", "Está durmiendo."], ["我□看书呢。", "Estoy leyendo."], ["你□做什么？", "¿Qué estás haciendo?"]] }]],
  ["呢", "ne", [
    { es: "devuelve la pregunta: ¿y...?", patron: "A 呢？", opciones: "呢 吗 吧 的", frases: [["我懂了，你□？", "Yo ya entendí, ¿y tú?"], ["这个是我的，那个□？", "Este es mío, ¿y ese?"], ["我想去，你们□？", "Yo quiero ir, ¿y ustedes?"], ["我们走了，他□？", "Nosotros ya nos vamos, ¿y él?"], ["我很好，你□？", "Estoy bien, ¿y tú?"], ["我喝茶，她□？", "Yo bebo té, ¿y ella?"]] }]],
  ["吧", "ba", [
    { es: "suaviza una propuesta: hagamos...", patron: "propuesta 吧", opciones: "吧 吗 呢 的", frases: [["我们去找他□！", "¡Vamos a buscarlo!"], ["我们再听一遍□。", "Escuchémoslo otra vez."], ["我们再想想□。", "Pensémoslo un poco más."], ["我们走□！", "¡Vámonos!"], ["一起去吃饭□。", "Vamos juntos a comer."], ["请坐□。", "Siéntate, por favor."]] }]],
  ["过", "guo", [
    { es: "haber tenido alguna vez la experiencia", patron: "verbo 过", opciones: "过 着 的 在", frases: [["你来□这里吗？", "¿Has venido aquí alguna vez?"], ["我没去□那个地方。", "Nunca he ido a ese lugar."], ["我没听□这个名字。", "Nunca he oído ese nombre."], ["我去□中国。", "He estado en China."], ["你吃□北京烤鸭吗？", "¿Has probado el pato pequinés?"], ["我没看□这个电影。", "No he visto esta película."]] }]],
  ["得", "de", [
    { es: "une la acción con cómo se hace", patron: "verbo 得 + cualidad", opciones: "得 的 地 了", frases: [["他走□很慢。", "Camina despacio."], ["这个孩子吃□很快。", "Este niño come rápido."], ["你走□真快！", "¡Qué rápido caminas!"], ["他说□很快。", "Habla muy rápido."], ["你写□很快。", "Escribes muy rápido."], ["她跑□不快。", "Ella no corre rápido."]] }]],
  ["地", "de", [
    { es: "une la manera con la acción: con calma, rápidamente...", patron: "manera 地 + verbo", opciones: "地 的 得 了", frases: [["他慢慢□走了。", "Se fue despacio."], ["请一个一个□说。", "Hablen uno por uno, por favor."], ["他认真□工作。", "Trabaja con seriedad."], ["他慢慢□站起来。", "Se levanta despacio."], ["她高兴□笑了。", "Sonrió contenta."]] }]],
  ["着", "zhe", [
    { es: "el estado sigue ahí mientras lo miras", patron: "verbo 着", opciones: "着 过 的 得", frases: [["他在那里坐□。", "Está sentado allí."], ["她一直看□我。", "No deja de mirarme."], ["您坐□，我去。", "Quédese sentado, voy yo."], ["门开□。", "La puerta está abierta."], ["他穿□一件红衣服。", "Lleva puesta una prenda roja."], ["桌子上放□一杯水。", "Sobre la mesa hay un vaso de agua."]] },
    { es: "cómo estás mientras haces otra cosa", patron: "verbo 着 + verbo", opciones: "着 过 的 得", frases: [["我喜欢坐□工作。", "Me gusta trabajar sentado."], ["他看□手机吃东西。", "Come mirando el celular."], ["妈妈坐□看手机。", "Mamá mira el celular sentada."], ["他站□吃饭。", "Come de pie."], ["我们走□去吧。", "Vamos a pie."]] }]],
  ["把", "bǎ", [
    { es: "adelanta el objeto: qué se hace con él", patron: "把 + cosa + verbo + resultado", opciones: "把 被 给 在", frases: [["请□手机给我。", "Dame el celular, por favor."], ["请□名字写在这里。", "Escribe el nombre aquí, por favor."], ["他□钱给了孩子。", "Le dio el dinero al niño."], ["请□门关上。", "Cierra la puerta, por favor."], ["我□书放在桌子上了。", "Puse el libro sobre la mesa."], ["他□水喝完了。", "Se bebió toda el agua."]] }]],
];

// Caracteres que se confunden por la forma.
const PARECIDOS = "己已巳 大太天夫犬 人入八 日目白自 土士 末未本 牛午 我找 买卖头 问间门们 马鸟乌 喝渴 了子 千干于 住往 请情清晴 妈吗码 他她它也 体休 几九儿 水永冰 看着 名各 学字 是定 师帅 老考 去云 吃气 书节 见贝 今令 田由甲 山出 东乐车 西四 小少 点占 会合 开井并 再在 的约 没设 不下 刀力 又文 王玉主 木本禾 拿拳 休体 吻物 茶菜 咖加 啡非 朋明 友反 家安 想思 国图 中申".split(" ");
