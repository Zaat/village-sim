/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   i18n_events.js — v0.60: the news of the village in Spanish. Display only: the simulation writes its sentences in English, and they
   are put into Spanish when they are shown. Each line: the English sentence | the Spanish one; {a} {b} … stand for names, numbers and words, which are
   looked up on their own ({x}: whole sentences, {w}: names, left as they are). A text of several sentences is translated sentence by sentence; if one of them is unknown, all of it stays English.
   ========================================================================== */
const I18N_EVENTS = `
{a} drove off {b} for good.|{a} ahuyentó a {b} para siempre.
Needs your attention|Necesita tu atención
Responding|En marcha
Easing|Mejorando
Didn't work|No funcionó
Urgent · Needs your attention|Urgente · Necesita tu atención
Urgent · Responding|Urgente · En marcha
Urgent · Easing|Urgente · Mejorando
Urgent · Didn't work|Urgente · No funcionó
▲ worsening|▲ empeora
▼ easing|▼ mejora
● steady|● estable
Mute|Silenciar
Mute for a year|Silenciar un año
Critical|Crítico
Mostly fine|Casi todo bien
Give an order|Dar una orden
Council record|Historial del consejo
council deciding…|el consejo lo decide…
no answer|sin respuesta
Details · since|Detalles · desde
Population falling fast|La población cae deprisa
A long decline|Un largo declive
The village is dying out|La aldea se extingue
Food is running low|Queda poca comida
Not enough firewood for winter|Falta leña para el invierno
The power stations are short of fuel|A las centrales les falta combustible
Building is held up for want of stone|Las obras esperan por falta de piedra
Building is held up for want of metal|Las obras esperan por falta de metal
Not enough homes|Faltan casas
The village is divided|La aldea está dividida
People are unhappy and worn out|La gente está triste y agotada
A rival faction|Una facción rival
An outpost is slipping away|Un puesto se nos escapa
{a} is slipping away|{a} se nos escapa
A plague is spreading|Se extiende una peste
Disaster|Desastre
The village is poorly defended|La aldea está mal defendida
The army is going hungry|El ejército pasa hambre
Research is held up|La investigación está parada
The next age is held back|La próxima época se retrasa
A rival is closing in|Un rival se acerca
Many homes stand empty|Muchas casas están vacías
{a} villagers are ill (the sick are quarantined).|{a} aldeanos están enfermos (los enfermos están en cuarentena).
{a} villagers are ill.|{a} aldeanos están enfermos.
{a} villager is ill (the sick are quarantined).|{a} aldeano está enfermo (los enfermos están en cuarentena).
{a} villager is ill.|{a} aldeano está enfermo.
Sickness spreads where people gather; the old and the very young suffer most.|La enfermedad se extiende donde se junta la gente; los mayores y los más pequeños sufren más.
The firewood has run out and the village is freezing.|Se acabó la leña y la aldea se congela.
The woods are cut and the village is out of timber.|Los bosques están talados y la aldea no tiene madera.
Civil strife has broken out: neighbours are fighting each other.|Ha estallado un conflicto civil: los vecinos luchan entre sí.
A raid on a village with few defenders ends in loot, burning and death.|Un asalto a una aldea con pocos defensores acaba en saqueo, fuego y muerte.
Soldiers who are hungry or beaten desert, and the village is left open.|Los soldados hambrientos o vencidos desertan, y la aldea queda abierta.
Outposts that feel forgotten or overtaxed break away and take their people with them.|Los puestos olvidados o con demasiados impuestos se separan y se llevan a su gente.
People take shelter by themselves; the bell makes sure that everybody does it well, also those who would be too late or do not know how.|La gente se protege sola; la campana hace que todos lo hagan bien, también quien llegaría tarde o no sabe cómo.
Fewer are killed or buried when a building falls.|Mueren o quedan sepultados menos cuando cae un edificio.
Lasts 2 days.|Dura 2 días.
Rebuilding|Reconstrucción
since|desde
Urgent|Urgente
{a} building down|{a} edificio caído
{a} building down · stone is short|{a} edificio caído · falta piedra
{a} building down · {b} without a home|{a} edificio caído · {b} sin casa
{a} building down · {b} without a home · stone is short|{a} edificio caído · {b} sin casa · falta piedra
{a} buildings down|{a} edificios caídos
{a} buildings down · stone is short|{a} edificios caídos · falta piedra
{a} buildings down · {b} without a home|{a} edificios caídos · {b} sin casa
{a} buildings down · {b} without a home · stone is short|{a} edificios caídos · {b} sin casa · falta piedra
Homes back fast|Casas de vuelta pronto
Rebuild stronger|Reconstruir más fuerte
home sooner, weaker walls|antes en casa, muros más débiles
slower, holds much better|más lento, aguanta mucho mejor
Homes are going up fast|Ya se reconstruye deprisa
Being rebuilt stronger|Ya se reconstruye más fuerte
Nothing to rebuild|Nada que reconstruir
Put up in haste after a disaster|Levantados deprisa tras un desastre
Homes back fast: twice the hands and light timber, so people are home sooner, but it takes more wood and falls more easily next time.|Casas de vuelta pronto: el doble de manos y madera ligera; la gente vuelve antes a casa, pero gasta más madera y se cae con más facilidad la próxima vez.
Rebuild stronger: more stone and slower, but it holds much better.|Reconstruir más fuerte: más piedra y más lento, pero aguanta mucho mejor.
With no order it all goes up as it was, at an ordinary pace.|Sin ninguna orden, todo se levanta como estaba, al ritmo normal.
Twice as many people clear and build, in light timber: people are home sooner.|El doble de gente limpia y construye con madera ligera: la gente vuelve antes a casa.
It takes more wood and hands from other work, and these buildings fall more easily next time.|Gasta más madera y quita manos a otros trabajos, y estos edificios se caen con más facilidad la próxima vez.
Lasts until all is rebuilt.|Dura hasta que todo esté reconstruido.
The council wants everybody home again soon: light timber, and all the hands there are.|El consejo quiere a todos pronto en casa: madera ligera y todas las manos posibles.
Disasters are shown in the pixel view for now. 3D comes back when it is over.|Los desastres se muestran por ahora en la vista de píxeles. El 3D vuelve cuando termina.
A bear was killed.|Han matado a un oso.
A wolf was killed.|Han matado a un lobo.
The last {a} are gone from the land.|Ya no queda en la tierra ningún rastro de: {a}.
The foxes will go hungry.|Los zorros pasarán hambre.
Hunters will have to range further.|Los cazadores tendrán que ir más lejos.
{a} staggers back to the village, half-starved.|{a} vuelve a la aldea tambaleándose, casi muerto de hambre.
{a}'s {b} to {c} was caught in bad weather and the cargo was lost.|{a} iba hacia {c} cuando le sorprendió el mal tiempo, y la carga se perdió.
{a}'s {b} to {c} was caught in bad weather and the cargo was lost, and {d} with it.|{a} iba hacia {c} cuando le sorprendió el mal tiempo; se perdieron la carga y {d}.
{a} was lost at sea on the voyage home.|{a} se perdió en el mar en el viaje de vuelta.
A storm batters {a} roofs and fences.|Una tormenta golpea {a} tejados y vallas.
A violent storm tears across the island and flattens the young crops in {a} field.|Una violenta tormenta cruza la isla y aplasta los cultivos de {a} campo.
A violent storm tears across the island and flattens the young crops in {a} fields.|Una violenta tormenta cruza la isla y aplasta los cultivos de {a} campos.
A violent storm tears across the island and flattens the young crops in {a} fields and batters {b} roofs.|Una violenta tormenta cruza la isla, aplasta los cultivos de {a} campos y golpea {b} tejados.
A violent storm tears across the island and flattens the young crops in {a} field and batters {b} roofs.|Una violenta tormenta cruza la isla, aplasta los cultivos de {a} campo y golpea {b} tejados.
A bitter winter sets in.|Empieza un invierno muy duro.
The cold will be harsh this year.|El frío será intenso este año.
The summer is dry.|El verano es seco.
The crops grow slowly.|Los cultivos crecen despacio.
{a} arrives seeking shelter, and is welcomed.|{a} llega en busca de refugio y es bien recibido.
{a} arrive seeking shelter, and are welcomed.|{a} llegan en busca de refugio y son bien recibidos.
A fever sweeps through the village; {a} fall ill.|Una fiebre recorre la aldea; {a} caen enfermos.
A pack of {a} wolves has been spotted near the village!|¡Han visto una manada de {a} lobos cerca de la aldea!
{a} and {b} debated {c} and parted angrily.|{a} y {b} debatieron ({c}) y se separaron enfadados.
{a} and {b} debated {c} and each gave ground.|{a} y {b} debatieron ({c}) y ambos cedieron un poco.
A new circle forms: {a} ({b}).|Se forma un nuevo círculo: {a} ({b}).
{a} has drifted apart.|{a} se ha disuelto poco a poco.
{a} and {b} have fallen into rivalry.|{a} y {b} se han vuelto rivales.
{a} and {b} have grown close.|{a} y {b} se han acercado.
No single circle holds the council now.|Ningún círculo domina ya el consejo.
It governs as a coalition of independents.|Gobierna como una coalición de independientes.
{a} now leads the council with {b} of {c} seats, pledging {d}.|{a} dirige ahora el consejo con {b} de {c} puestos y promete {d}.
The villagers gather to choose their first council.|Los aldeanos se reúnen para elegir su primer consejo.
The council term ends and the villagers vote.|Termina el mandato del consejo y los aldeanos votan.
{a} is chosen Chief.|{a} sale elegido como jefe.
Votes: {a}.|Votos: {a}.
{a} is chosen by the villagers to join the council as {b}.|Los aldeanos eligen a {a} para el consejo ({b}).
You decide: {x}|Tú decides: {x}
Council: {x}|Consejo: {x}
The council meets, but the rival council across the square has nothing to do with it, and nothing is decided.|El consejo se reúne, pero el consejo rival al otro lado de la plaza no quiere saber nada, y no se decide nada.
The council meeting dissolves into bickering and nothing is decided.|La reunión del consejo acaba en discusiones y no se decide nada.
Food has gone missing from the stores.|Ha desaparecido comida de los almacenes.
They keep it.|La mantienen.
They will try another approach if it continues.|Probarán otra cosa si continúa.
Today is the {a}.|Hoy es {a}.
The village will gather at the fire tonight.|Esta noche la aldea se reunirá junto al fuego.
Midsummer Games results: {a}.|Resultados de los Juegos de Verano: {a}.
The {a} was enjoyed by all.|Todos disfrutaron de {a}.
The village sets its mind to {a}.|La aldea se dedica ahora a estudiar: {a}.
Discovery!|¡Descubrimiento!
{a} and the villagers have learned {b}.|{a} y los aldeanos han aprendido: {b}.
The villagers have learned {a}.|Los aldeanos han aprendido: {a}.
A new age dawns: the {a}.|Comienza una nueva era: {a}.
New homes and storehouses will now be built as {a}; old ones can be upgraded.|Las casas y los almacenes nuevos serán ahora {a}; los antiguos se pueden mejorar.
With so many gone, the village forgets how to {a}.|Con tantas ausencias, la aldea olvida: {a}.
What was learned must be learned again.|Habrá que volver a aprenderlo.
{a} find little the village wants to trade, and move on.|{a} no encuentran nada que comerciar aquí y siguen su camino.
The council sends {a} away without trading.|El consejo despide a {a} sin comerciar.
{a} weigh anchor and sail home.|{a} levan anclas y vuelven a casa.
{a} pack up and leave.|{a} recogen y se marchan.
A merchant ship from {a} drops anchor at the dock.|Un barco mercante de {a} echa el ancla en el muelle.
A caravan of {a} arrives at the market.|Una caravana de {a} llega al mercado.
Work begins on the {a}.|Empiezan las obras: {a}.
Work begins on the {a}, at your order.|Empiezan las obras por orden tuya: {a}.
Work begins on {a}.|Empiezan las obras: {a}.
The {a} is finished!|¡Obra terminada: {a}!
{a} are proud of their work.|{a} se enorgullecen de su trabajo.
The village is learning from {a}: {b}.|La aldea está aprendiendo de {a}: {b}.
The village has learned from {a}: {b}.|La aldea ha aprendido de {a}: {b}.
The village has learned hard from {a}: {b}.|La aldea ha aprendido por las malas de {a}: {b}.
A neglected {a} collapses.|Se derrumba un edificio descuidado ({a}).
A neglected {a} collapses, leaving {b} homeless.|Se derrumba un edificio descuidado ({a}) y {b} se queda sin hogar.
The village has become a {a}.|La aldea tiene ahora otro gobierno: {a}.
The village has become an {a}.|La aldea tiene ahora otro gobierno: {a}.
{a} has died.|{a} ha muerto.
{a}, {b} and {c}, takes up the leadership as their child and heir.|{a}, {b} y {c}, asume el mando como hijo y heredero.
The term ends, but {a} does not stand to be judged: the Chief names a council of loyal supporters, and no one dares object.|Termina el mandato, pero {a} no se somete a votación: nombra un consejo de fieles y nadie se atreve a protestar.
{a} begins to preach of a higher meaning.|{a} empieza a predicar un sentido más alto.
{a} begins to preach of a higher meaning in these hard times.|{a} empieza a predicar un sentido más alto en estos tiempos difíciles.
{a} listen and take it to heart.|{a} escuchan y lo toman en serio.
{a} has {b} seized and locked in the stocks as critics.|{a} manda apresar a {b} y ponerlos en el cepo por sus críticas.
The village goes quiet.|La aldea calla.
{a} eases the heavy hand: some orders are withdrawn and some grievances heard.|{a} afloja la mano: se retiran algunas órdenes y se escuchan algunas quejas.
Hot words between {a} and {b} come to blows: {c} and {d} fight in the street.|Las palabras entre {a} y {b} llegan a las manos: {c} y {d} se pelean en la calle.
{a}, {b} and {c}, seizes power with {d} supporters.|{a}, {b} y {c}, toma el poder con {d} seguidores.
{a}, {b} and {c}, seizes power with {d} supporters in a time of crisis.|{a}, {b} y {c}, toma el poder con {d} seguidores en plena crisis.
The old council is dismissed.|El antiguo consejo queda destituido.
The old council is dismissed and {a} is locked in the stocks.|El antiguo consejo queda destituido y {a} acaba en el cepo.
The people rise against {a}.|El pueblo se levanta contra {a}.
The people rise against {a}, led by {b}.|El pueblo se levanta contra {a}, con {b} al frente.
The old order is overthrown.|El viejo orden ha caído.
The old order is overthrown and {a} falls in the struggle.|El viejo orden ha caído y {a} muere en la lucha.
The old order is overthrown and {a} fall in the struggle.|El viejo orden ha caído y {a} mueren en la lucha.
A new council will be chosen freely.|Se elegirá libremente un nuevo consejo.
{a} have had enough.|{a} están hartos.
{a} tells the council that {b} of them would rather leave than fight.|{a} dice al consejo que {b} de ellos prefieren irse antes que luchar.
{a} no longer recognise the council.|{a} ya no reconocen al consejo.
{a} gathers {b} of them under the old trees as a rival council, and the village has two governments.|{a} reúne a {b} de ellos bajo los viejos árboles como consejo rival, y la aldea tiene dos gobiernos.
The council's men try to seize {a}, but {b} stand together and drive them off.|Los hombres del consejo intentan apresar a {a}, pero {b} resisten juntos y los echan.
{a} put down their tools.|{a} dejan las herramientas.
{a} villagers refuse to work until the council changes its policy on {b}.|{a} aldeanos se niegan a trabajar hasta que el consejo cambie su política ({b}).
Fighting breaks out between the council's supporters and {a}.|Estallan las peleas entre los partidarios del consejo y {a}.
Blows are traded in the streets and the village is afraid.|Hay golpes en las calles y la aldea tiene miedo.
The fighting ends: the council's side holds the village.|Terminan las peleas: el bando del consejo conserva la aldea.
{a} are beaten and {b} is locked in the stocks.|{a} pierden y {b} acaba en el cepo.
{a} are beaten and their leader is gone.|{a} pierden y su líder ya no está.
The peace that follows is not a happy one.|La paz que sigue no es alegre.
The fighting ends in victory for {a}.|Las peleas terminan con la victoria de {a}.
{a} takes the leadership and the old council is dismissed.|{a} toma el mando y el antiguo consejo queda destituido.
The fighting dies down with neither side the winner.|Las peleas se apagan sin vencedor.
Everyone is tired of it, and a hard question remains: can these two halves live together?|Todos están cansados, y queda una pregunta difícil: ¿pueden convivir estas dos mitades?
{a} ({b} souls) board boats and sail over the horizon in search of new shores.|{a} ({b} almas) suben a los barcos y navegan más allá del horizonte en busca de nuevas costas.
They are not heard from again.|No se vuelve a saber de ellos.
{a} sail away with the council's blessing, {b} souls in all, and found {c} on the shore of {d}'s island.|{a} zarpan con la bendición del consejo, {b} almas en total, y fundan {c} en la costa de la isla de {d}.
{a} promises friendship.|{a} promete amistad.
{a} slip away by boat, {b} souls in all, and found {c} on the shore of {d}'s island.|{a} se escabullen en barco, {b} almas en total, y fundan {c} en la costa de la isla de {d}.
They leave angry, and they will remember how.|Se van enfadados, y no lo olvidarán.
{a} dwindle until there is no one left to gather.|{a} van a menos hasta que no queda nadie.
Their way is forgotten.|Su camino cae en el olvido.
A zealot of {a} denounces {b} in the street, and {c} and {d} come to blows.|Un fanático de {a} acusa a {b} en la calle, y {c} y {d} llegan a las manos.
In the new temple, the faithful of {a} and the old ways pray under one roof.|En el nuevo templo, los fieles de {a} y los de la vieja fe rezan bajo un mismo techo.
The rift between them narrows.|La distancia entre ellos se acorta.
{a} founds a movement, {b}.|{a} funda un movimiento: {b}.
{a} follow, and the older faith of the village is uneasy.|{a} les siguen, y la vieja fe de la aldea se inquieta.
A feud begins between the kin of {a} and {b} over {c}.|Empieza una enemistad entre las familias de {a} y {b} por {c}.
The feud between the kin of {a} and {b} has faded.|La enemistad entre las familias de {a} y {b} se ha apagado.
{a} wants more peace and quiet, and starts a cabin out in the trees.|{a} quiere más tranquilidad y empieza una cabaña entre los árboles.
{a} moves into a new cabin out in the trees.|{a} se muda a una cabaña nueva entre los árboles.
{a} moves into a new cabin out in the trees, with {b}.|{a} se muda con {b} a una cabaña nueva entre los árboles.
{a} tries a new line of work: {b}.|{a} prueba un nuevo oficio: {b}.
{a}'s idea of {b} catches on: people are willing to pay for it.|La idea de {a} ({b}) gusta: la gente está dispuesta a pagar.
{a} gives up on {b}: not enough customers.|{a} lo deja ({b}): no hay bastantes clientes.
The village agrees to work longer hours until the food holds out.|La aldea acepta trabajar más horas hasta que haya comida suficiente.
The village agrees to work longer hours until the winter wood is in.|La aldea acepta trabajar más horas hasta tener la leña del invierno.
Many volunteer.|Muchos se ofrecen.
The council orders longer hours for all.|El consejo ordena más horas para todos.
People grumble, but they work.|La gente refunfuña, pero trabaja.
A new record: the village raises its first {a}.|Nuevo récord: la aldea levanta su primer edificio de este tipo ({a}).
A new record: {a} people now live in the village.|Nuevo récord: {a} personas viven ya en la aldea.
Achievement: {a}. {x}|Logro: {a}. {x}
{a} building is waiting for {b} metal and there is no ore left to mine.|{a} edificio espera {b} de metal y ya no queda mineral.
{a} buildings are waiting for {b} metal and there is no ore left to mine.|{a} edificios esperan {b} de metal y ya no queda mineral.
Merchants may bring some, and old towers pulled down for rebuilding give some back.|Los mercaderes pueden traer algo, y las torres viejas que se derriban devuelven una parte.
Concern eased: {a} ({b}).|Preocupación aliviada: {a} ({b}).
Critical: {a}. {x}|Crítico: {a}. {x}
Concern: {a}. {x}|Preocupación: {a}. {x}
You call for a feast.|Convocas un banquete.
Food and firewood are set out, and the village will gather at the fire.|Se sacan comida y leña, y la aldea se reunirá junto al fuego.
Food is rationed for the next sixteen days.|La comida queda racionada los próximos dieciséis días.
Portions are smaller and tempers shorter.|Raciones más pequeñas y menos paciencia.
More hands are sent to the fields, the woods and the water.|Se envían más manos a los campos, los bosques y el agua.
Axes are handed out; every spare pair of hands goes to the woodpile.|Se reparten hachas; todas las manos libres van a por leña.
Picks are handed out; every spare pair of hands goes to the quarry.|Se reparten picos; todas las manos libres van a la cantera.
The council sends scouts to look for new ground to settle.|El consejo envía exploradores a buscar tierras nuevas.
A building drive is called: more hands go to raising homes.|Se convoca una campaña de obras: más manos para levantar casas.
All hands are called to work.|Se llama a todos al trabajo.
There will be no idling until the crisis passes.|No habrá descanso hasta que pase la crisis.
Prospectors are sent out to look for coal, oil and peat, and for new rock.|Salen prospectores a buscar carbón, petróleo, turba y roca nueva.
The muster is called: horns sound and villagers take up arms for the days ahead.|Se llama a las armas: suenan los cuernos y los aldeanos se preparan.
The village is fortified: a stronger watch is set and the dock is manned day and night.|La aldea se fortifica: más guardia, y el muelle vigilado día y noche.
You send tribute to {a} to keep the peace.|Envías un tributo a {a} para mantener la paz.
The council looks for a site for the {a} and finds none.|El consejo busca un lugar para la obra ({a}) y no lo encuentra.
The council holds back the public works: the coins are saved for the colony ship.|El consejo frena las obras públicas: guarda las monedas para la nave de la colonia.
At your order, a supply ship leaves for {a}.|Por orden tuya, una nave de suministros sale hacia {a}.
The council talks over {a} and decides nothing.|El consejo habla del asunto ({a}) y no decide nada.
Without being asked, the council answers {a}: {b}.|Sin que nadie lo pida, el consejo responde ({a}): {b}.
Without being asked, the council answers {a}: {b}, though it is not the best fit.|Sin que nadie lo pida, el consejo responde ({a}): {b}, aunque no es lo más adecuado.
{a} leads {b} settlers aboard a ship to found {c}, a logging outpost {e} tiles to the {f}.|{a} guía a {b} colonos en un barco para fundar {c} (puesto de tala), a {e} casillas al {f}.
{a} leads {b} settlers on the road to found {c}, a logging outpost {e} tiles to the {f}.|{a} guía a {b} colonos por el camino para fundar {c} (puesto de tala), a {e} casillas al {f}.
{a} leads {b} settlers aboard a ship to found {c}, a quarry outpost {e} tiles to the {f}.|{a} guía a {b} colonos en un barco para fundar {c} (puesto de cantera), a {e} casillas al {f}.
{a} leads {b} settlers on the road to found {c}, a quarry outpost {e} tiles to the {f}.|{a} guía a {b} colonos por el camino para fundar {c} (puesto de cantera), a {e} casillas al {f}.
{a} leads {b} settlers aboard a ship to found {c}, a farming hamlet {e} tiles to the {f}.|{a} guía a {b} colonos en un barco para fundar {c} (caserío agrícola), a {e} casillas al {f}.
{a} leads {b} settlers on the road to found {c}, a farming hamlet {e} tiles to the {f}.|{a} guía a {b} colonos por el camino para fundar {c} (caserío agrícola), a {e} casillas al {f}.
{a} leads {b} settlers aboard a ship to found {c}, a fishing station {e} tiles to the {f}.|{a} guía a {b} colonos en un barco para fundar {c} (puesto de pesca), a {e} casillas al {f}.
{a} leads {b} settlers on the road to found {c}, a fishing station {e} tiles to the {f}.|{a} guía a {b} colonos por el camino para fundar {c} (puesto de pesca), a {e} casillas al {f}.
No word comes from the settlers bound for {a}.|No hay noticias de los colonos que iban a {a}.
The party was lost on the way.|El grupo se perdió por el camino.
The settlers reach {a}, but {b} did not survive the journey.|Los colonos llegan a {a}, pero {b} no sobrevivieron al viaje.
{a} begin to build.|{a} empiezan a construir.
The settlers reach {a} and begin to build.|Los colonos llegan a {a} y empiezan a construir.
{a} souls under {b}.|{a} almas, dirigidas por {b}.
{a} has grown into a {b}: {c} souls.|{a} ha crecido ({b}): {c} almas.
{a} has died out; its fields and huts are empty.|{a} se ha extinguido; sus campos y cabañas están vacíos.
{a} has had enough of taxes and distance.|{a} se ha cansado de los impuestos y de la distancia.
Its {a} people declare themselves free and want nothing more to do with the village.|Sus {a} habitantes se declaran libres y no quieren saber nada más de la aldea.
Its {a} people declare themselves free, and the village must now deal with them as neighbours.|Sus {a} habitantes se declaran libres, y la aldea deberá tratarlos como vecinos.
Its {a} people declare themselves free, and the village must now deal with them as neighbours, and they have not forgotten.|Sus {a} habitantes se declaran libres; la aldea deberá tratarlos como vecinos, y ellos no han olvidado.
The scouts are back: {a} tiles of new land were found, mostly to the {b}.|Vuelven los exploradores: han hallado {a} casillas de tierra nueva, sobre todo al {b}.
The scouts are back: they found no new ground within reach.|Vuelven los exploradores: no hay tierra nueva al alcance.
A crew of {a} lifts off from the launch site to found {b} on {c}.|Una tripulación de {a} despega para fundar {b} en {c}.
The supply ship for {a} cannot go: the village cannot pay for it.|La nave de suministros para {a} no puede salir: la aldea no puede pagarla.
Supply ships reach {a} again.|Las naves de suministros vuelven a llegar a {a}.
{a} is mended at {b}.|{b}: ya está reparado ({a}).
{a} at {b} is raised to level {c}.|{b}: {a} sube al nivel {c}.
Work begins on {a} level {b} at {c}.|{c}: empiezan las obras de {a}, nivel {b}.
{a} begins to study {b}.|{a} empieza a estudiar: {b}.
{a} learns {b}.|{a} aprende: {b}.
{a} breaks down at {b}.|{b}: avería ({a}).
{a} breaks down at {b}: the people are at risk until it is mended.|{b}: avería ({a}); la gente corre peligro hasta que se repare.
{a} can feed itself and keep itself breathing now: all five systems run, and no supply ships are needed.|{a} ya se alimenta y respira por sí misma: los cinco sistemas funcionan y no hacen falta suministros.
{a} no longer stands on its own.|{a} ya no se vale por sí misma.
{a} no longer stands on its own: {b} falls short.|{a} ya no se vale por sí misma: falta {b}.
Contact with {a} is lost.|Se ha perdido el contacto con {a}.
The colony has failed.|La colonia ha fracasado.
{a} is independent, a civilization on another world, {b} people strong.|{a} es independiente: una civilización en otro mundo, con {b} habitantes.
The village is second to the stars, after {a}.|La aldea es la segunda en llegar a las estrellas, después de {a}.
The village is first to the stars.|La aldea es la primera en llegar a las estrellas.
{a} has founded a colony on {b}.|{a} ha fundado una colonia en {b}.
The space race has a rival.|La carrera espacial tiene un rival.
{a} has sent a second crew to found a colony on {b}.|{a} ha enviado una segunda tripulación para fundar una colonia en {b}.
The colony of {a} has failed.|La colonia de {a} ha fracasado.
They are said to be preparing another.|Dicen que preparan otra.
The colony of {a} has failed for good.|La colonia de {a} ha fracasado para siempre.
{a}'s colony is a self-sustaining civilization on {b}, {c} people strong.|La colonia de {a} en {b} ya se sostiene sola, con {c} habitantes.
{a} is first to the stars.|{a} es la primera en llegar a las estrellas.
The village's own colony can still become independent, second.|La colonia de la aldea aún puede ser independiente, en segundo lugar.
The colony of {a} is independent too, {b} people strong.|La colonia de {a} también es independiente, con {b} habitantes.
The bridge at {a} is abandoned: the builders could not finish it.|El puente de {a} se abandona: los constructores no pudieron terminarlo.
Builders start a {a} bridge at {b}.|Los constructores empiezan un puente ({a}) en {b}.
The {a} bridge at {b} is finished.|El puente ({a}) de {b} está terminado.
People cross the water on foot.|La gente cruza el agua a pie.
The works are done: {a}.|Las obras han terminado: {a}.
{a} tiles of new ground.|{a} casillas de suelo nuevo.
Satellites have spotted a meteor heading for the island.|Los satélites han visto un meteorito que se dirige a la isla.
It will strike in about two days.|Caerá en unos dos días.
The sirens sound.|Suenan las sirenas.
The water will rise, and people have a little time to get to safety.|El agua va a subir, y la gente tiene un poco de tiempo para ponerse a salvo.
A tornado is coming, and people have a little time to get to safety.|Viene un tornado, y la gente tiene un poco de tiempo para ponerse a salvo.
The ground heaves and roars.|El suelo se agita y ruge.
A great earthquake shakes the village.|Un gran terremoto sacude la aldea.
The ground trembles.|El suelo tiembla.
A small earthquake shakes the village.|Un pequeño terremoto sacude la aldea.
The ground shakes.|El suelo tiembla.
An earthquake has struck the village.|Un terremoto ha golpeado la aldea.
The water is rising fast.|El agua sube deprisa.
A great flood is coming over the low ground.|Una gran inundación cubre las tierras bajas.
The water is rising over its banks.|El agua se desborda.
People leave the low ground.|La gente deja las tierras bajas.
The sky darkens and a small funnel cloud is forming.|El cielo se oscurece y se forma una pequeña nube en embudo.
The sky turns black and a huge funnel cloud is forming.|El cielo se vuelve negro y se forma una enorme nube en embudo.
The sky turns dark and a funnel cloud is forming.|El cielo se oscurece y se forma una nube en embudo.
People run for shelter.|La gente corre a refugiarse.
People run for their lives.|La gente corre para salvar la vida.
A bright light is growing in the sky.|Una luz brillante crece en el cielo.
A meteor is coming, and people flee from where it will fall.|Viene un meteorito, y la gente huye del lugar donde caerá.
The last of the wreckage has been cleared away.|Ya se han retirado los últimos escombros.
Now the village can rebuild what fell.|Ahora la aldea puede reconstruir lo que cayó.
Everything that fell has been rebuilt, {a} days after the disaster.|Todo lo que cayó está reconstruido, {a} días después del desastre.
The council decides to keep the water where the meteor fell.|El consejo decide conservar el agua donde cayó el meteorito.
A dock will turn the crater into a marina.|Un muelle convertirá el cráter en un puerto deportivo.
A smaller aftershock shakes the village.|Una réplica más débil sacude la aldea.
{a} more building needs repairs.|{a} edificio más necesita reparaciones.
{a} more buildings need repairs.|{a} edificios más necesitan reparaciones.
Fire!|¡Fuego!
A {a} has caught fire.|Se ha incendiado un edificio ({a}).
A {a} has caught fire, with {b} inside.|Se ha incendiado un edificio ({a}), con {b} dentro.
The village counts its losses after {a}: {b}.|La aldea cuenta sus pérdidas tras {a}: {b}.
The village holds a day of mourning for those it lost in {a}.|La aldea guarda un día de luto por quienes perdió en {a}.
{a} heard about {b} and sent help: {c} food and {d} wood.|{a} supo de {b} y envió ayuda: {c} de comida y {d} de madera.
The council decides to rebuild what fell stronger than before.|El consejo decide reconstruir lo caído con más resistencia que antes.
The village chooses a quiet spot at its edge for a graveyard.|La aldea elige un lugar tranquilo a las afueras para el cementerio.
{a} is pulled alive from the wreckage.|Sacan a {a} con vida de los escombros.
{a} are pulled alive from the wreckage.|Sacan a {a} con vida de los escombros.
Wolves have carried off the body of {a}.|Los lobos se han llevado el cuerpo de {a}.
An empty grave is marked in the graveyard.|En el cementerio se señala una tumba vacía.
The wreck lies off the coast; perhaps it could be salvaged one day.|Los restos están frente a la costa; quizá algún día se puedan rescatar.
{a} stands empty.|{a} está vacío.
Its huts may still hold something worth bringing home.|En sus cabañas puede quedar algo que valga la pena traer.
Fishers speak of {a} to the {b}.|Los pescadores hablan de {a} al {b}.
Fishers speak of {a} across the water, to the {b}.|Los pescadores hablan de {a} al otro lado del agua, al {b}.
Hunters speak of {a} to the {b}.|Los cazadores hablan de {a} al {b}.
{a} was hurt in a fall at {b}.|{a} se hirió en una caída en {b}.
Writings found at {a} teach again how to {b}, which had been forgotten.|Unos escritos hallados en {a} enseñan de nuevo algo olvidado: {b}.
{a} was lost at sea on the way home from {b}.|{a} se perdió en el mar al volver de {b}.
Nobody is free to lead the expedition, and it is put off.|Nadie está libre para dirigir la expedición, y se aplaza.
{a}'s scholars teach the village {b} for {c} coins.|Los sabios de {a} enseñan a la aldea ({b}) por {c} monedas.
The dry summer has drained the river-pools: something glints in the mud.|El verano seco ha vaciado las pozas del río: algo brilla en el barro.
{a} was lost at sea with a boatload of timber.|{a} se perdió en el mar con un barco lleno de madera.
{a} brings {b} loads of timber across the water.|{a} trae {b} cargas de madera por el agua.
Another boat is launched to fetch timber from the far shores.|Se bota otro barco para traer madera de las costas lejanas.
{a} has found a settlement to the {b} on foot: {c}, home to {d}.|{a} ha hallado a pie un poblado al {b}: {c} ({d}).
{a} have found a settlement to the {b} on foot: {c}, home to {d}.|{a} han hallado a pie un poblado al {b}: {c} ({d}).
{a} has found land to the {b}: {c}, a settlement of {d}.|{a} ha hallado tierra al {b}: {c}, un poblado ({d}).
{a} have found land to the {b}: {c}, a settlement of {d}.|{a} han hallado tierra al {b}: {c}, un poblado ({d}).
No answer came in time, so the council decided.|No hubo respuesta a tiempo, así que decidió el consejo.
{a} are given shelter in the village.|{a} reciben refugio en la aldea.
The craftsman’s new method works, and speeds the learning of the village.|El nuevo método del artesano funciona y acelera el aprendizaje de la aldea.
The craftsman’s new method comes to nothing.|El nuevo método del artesano no sirve de nada.
The council musters a watch of villagers: {a} take up arms.|El consejo reúne una guardia de aldeanos: {a} toman las armas.
{a} stands with the village against the raiders.|{a} se une a la aldea contra los saqueadores.
{a} stand with the village against the raiders.|{a} se unen a la aldea contra los saqueadores.
The defence holds: {a} raiders and {b} defenders fall.|La defensa resiste: caen {a} saqueadores y {b} defensores.
The fight at the village costs {a} defenders and {b} raiders.|La lucha en la aldea cuesta {a} defensores y {b} saqueadores.
{a} drives off attackers from {b}.|{a} rechaza a los atacantes de {b}.
{a} drives off attackers from {b}, with soldiers sent from the village.|{a} rechaza a los atacantes de {b} con soldados enviados por la aldea.
{a} is overrun by {b}'s warriors and abandoned.|Los guerreros de {b} toman {a}, que queda abandonado.
Attackers from {a} strike {b}: {c} of its people are lost.|Atacantes de {a} golpean {b}: se pierden {c} habitantes.
{a} soldiers set out against {b}.|{a} soldados parten contra {b}.
The army returns from {a} victorious.|El ejército vuelve victorioso de {a}.
The army returns from {a} victorious, though {b} did not come home.|El ejército vuelve victorioso de {a}, aunque {b} no regresó.
{a} will pay tribute for a time.|{a} pagará tributo durante un tiempo.
Plunder: {a} food, {b} firewood, {c} stone.|Botín: {a} de comida, {b} de leña, {c} de piedra.
The campaign against {a} fails.|La campaña contra {a} fracasa.
{a} soldiers are lost, and the survivors straggle home.|Se pierden {a} soldados, y los supervivientes vuelven como pueden.
The army fights {a}'s warriors to a bloody standstill and withdraws with {b} fallen.|El ejército y los guerreros de {a} quedan en tablas; se retira con {b} caídos.
{a} is closing in.|{a} se acerca.
Unless the village can hold them off or buy peace, it will be taken in {a} days.|Si la aldea no resiste ni compra la paz, caerá en {a} días.
{a} is at the gates in {b} days.|{a} estará a las puertas en {b} días.
The village must act now.|La aldea debe actuar ya.
{a} takes the village.|{a} toma la aldea.
Its people are absorbed, and the old ways end.|Su gente es absorbida y las viejas costumbres terminan.
{a} and {b} are wed, and the village feasts together.|{a} y {b} se casan, y toda la aldea lo celebra.
The village gathers to bury one of its own and share memories.|La aldea se reúne para enterrar a uno de los suyos y compartir recuerdos.
The village gathers to bury {a} of its own and share memories.|La aldea se reúne para enterrar a {a} de los suyos y compartir recuerdos.
An evening of stories and songs by the fire lifts everyone’s spirits.|Una noche de cuentos y canciones junto al fuego anima a todos.
A sickness spreads from {a}.|Una enfermedad se extiende desde {a}.
People are falling ill, and the council must decide what to do.|La gente enferma, y el consejo debe decidir qué hacer.
The plague has passed.|La plaga ha pasado.
{a} died, {b} recovered.|{a} murieron, {b} se recuperaron.
{a} chooses {b} to lead its own council.|{a} elige a {b} para dirigir su propio consejo.
{a} of {b} sends word: the people there feel forgotten.|{a}, de {b}, manda decir que allí la gente se siente olvidada.
Teachers from the village sell lessons in {a} to {b} for {c} coins.|Maestros de la aldea venden lecciones ({a}) a {b} por {c} monedas.
A stranger from {a} is caught watching the workshops and sent away.|Descubren a un forastero de {a} espiando los talleres y lo echan.
Word comes that {a} has learned {b}; a spy may have been at work.|Se dice que {a} ha aprendido algo ({b}); quizá fue obra de un espía.
A spy returns from {a} with the secret of {b}.|Un espía vuelve de {a} con un secreto: {b}.
Families move out to {a}: the outpost becomes a place to live.|Varias familias se mudan a {a}: el puesto se convierte en un lugar para vivir.
Families are settling at a new spot to the {a}: the {b}.|Varias familias se instalan en un lugar nuevo al {a}: {b}.
{a} is now part of the city: the streets have grown together, and it keeps its name as a district.|{a} ya es parte de la ciudad: las calles se han unido, y conserva su nombre como barrio.
A field at the heart of the town is given up for building; the farmers will plough new ground further out.|Un campo del centro se cede para construir; los granjeros ararán tierra nueva más lejos.
Quiet streets: {a} homes stand empty and the quarter is falling silent.|Calles calladas: {a} casas están vacías y el barrio se apaga.
The nearby quarries are running thin.|Las canteras cercanas se agotan.
A boat brings back a load of stone from a far shore.|Un barco trae piedra de una costa lejana.
Boats have fetched {a} stone from far shores.|Los barcos han traído {a} de piedra de costas lejanas.
The prospectors return: a new face is opened in the {a} workings.|Vuelven los prospectores: se abre un frente nuevo ({a}).
The prospectors return with nothing new: the known deposits are all there is.|Los prospectores vuelven sin novedades: no hay más yacimientos que los conocidos.
The council commissions a plan: the town will grow as a {a}.|El consejo encarga un plan para el crecimiento del pueblo: {a}.
There is no room for that in {a} just now.|Ahora no hay sitio para eso en {a}.
to lay out a square in {a}.|trazar una plaza en {a}.
to rebuild an old home in {a}.|reconstruir una casa vieja en {a}.
to keep the oldest home in {a} as it is.|conservar la casa más antigua de {a} tal como está.
to raise the Monument in {a}.|levantar el Monumento en {a}.
to rebuild the worn homes of {a}, a few at a time.|reconstruir poco a poco las casas gastadas de {a}.
to lay a straight road from {a} toward the middle of town.|trazar un camino recto desde {a} hacia el centro.
Approved by your rule: {x}|Aprobado por tu regla: {x}
A project for {a} is waiting for your decision (Design, in the City card).|Un proyecto para {a} espera tu decisión (Diseño, en la tarjeta de la ciudad).
You turned down the project for {a}.|Has rechazado el proyecto para {a}.
You approved {x}|Has aprobado {x}
The project for {a} could not go ahead: things have changed since it was proposed.|El proyecto para {a} no pudo seguir: las cosas han cambiado desde que se propuso.
The treasury is behind with the wages of the watch and the scholars, and they are working less.|El tesoro debe sueldos a la guardia y a los sabios, y trabajan menos.
The treasury buys {a} food from outside for {b} coins: stores were low.|El tesoro compra {a} de comida fuera por {b} monedas: quedaba poca.
Public works: {a} ({b} coins).|Obras públicas: {a} ({b} monedas).
The settlement is now a {a}: {b}.|El poblado ha subido de rango ({a}): {b}.
A feast is held.|Se celebra un banquete.
Ambition won: {a}. {b}, and the village gets {c}.|Ambición lograda: {a}. {b}, y la aldea recibe {c}.
The worn homes of {a} have all been rebuilt.|Todas las casas gastadas de {a} están reconstruidas.
You mark a site for a {a}.|Marcas un lugar para construir: {a}.
The fire at the {a} is put out by the fire brigade.|Los bomberos apagan el fuego ({a}).
The fire at the {a} is put out by the fire brigade, but it is badly scorched.|Los bomberos apagan el fuego ({a}), pero el edificio queda muy quemado.
The neighbours put out the fire at the {a}.|Los vecinos apagan el fuego ({a}).
The neighbours put out the fire at the {a}, which is badly scorched.|Los vecinos apagan el fuego ({a}); el edificio queda muy quemado.
{a} and the neighbours put out the fire at the {b}.|{a} y los vecinos apagan el fuego ({b}).
{a} and the neighbours put out the fire at the {b}, which is badly scorched.|{a} y los vecinos apagan el fuego ({b}); el edificio queda muy quemado.
The {a} burned to the ground.|Un edificio ardió hasta los cimientos ({a}).
The {a} burned to the ground, leaving {b} homeless.|Un edificio ardió hasta los cimientos ({a}) y {b} se queda sin hogar.
The fire spreads to a neighbouring {a}.|El fuego pasa a un edificio vecino ({a}).
The council sets {a} aside as a nature reserve: no felling and no building there.|El consejo declara {a} reserva natural: allí no se tala ni se construye.
{a} was the last.|{a} fue el último habitante.
The village is empty.|La aldea está vacía.
With only one soul left, the village is close to dying out.|Con una sola persona, la aldea está a punto de extinguirse.
With only {a} people left, the village is close to dying out.|Con solo {a} personas, la aldea está a punto de extinguirse.
Nobody is free to take the trading voyage, and it is put off.|Nadie está libre para el viaje comercial, y se aplaza.
The standing route to {a} no longer pays, and is given up.|La ruta fija a {a} ya no compensa y se abandona.
The new quay is finished: stone-edged berths, a warehouse and room for cargo ships.|El nuevo embarcadero está listo: atraques de piedra, un almacén y sitio para cargueros.
The port is finished: cranes, customs sheds and a shipyard.|El puerto está terminado: grúas, aduana y astillero.
Carracks can be built here.|Aquí se pueden construir carracas.
A {a} is launched from the {b}.|Botan un barco ({a}) en {b}.
A small band of settlers makes camp beside the water.|Un pequeño grupo de colonos acampa junto al agua.
{a} and {b} became friends.|{a} y {b} se hicieron amigos.
{a} is expecting a child.|{a} espera un bebé.
{a} was born to {b} and {c}.|Ha nacido {a}, de {b} y {c}.
{a} was born to {b}.|Ha nacido {a}, de {b}.
{a} died of old age.|{a} murió de viejo.
{a} died of old age at {b}.|{a} murió de viejo a los {b} años.
{a} died of hunger.|{a} murió de hambre.
{a} died of illness.|{a} murió por enfermedad.
{a} starved.|{a} murió de hambre.
{a} froze to death.|{a} murió de frío.
Spring arrives.|Llega la primavera.
The snow melts and the fields stir.|La nieve se derrite y los campos despiertan.
Summer begins.|Empieza el verano.
Long warm days.|Días largos y cálidos.
Autumn comes.|Llega el otoño.
Time to bring in the harvest and stack firewood.|Es hora de recoger la cosecha y apilar leña.
Winter settles in.|Llega el invierno.
The fields are frozen.|Los campos están helados.
A wet year: crops should do well and the streams run full.|Un año lluvioso: buenos cultivos y arroyos llenos.
A dry year: the fields will struggle without rain.|Un año seco: a los campos les costará sin lluvia.
Warm hearths again; the cold has eased.|Vuelve el calor a los hogares; el frío ha aflojado.
The firewood has run out.|Se ha acabado la leña.
The village is freezing!|¡La aldea se congela!
{a} has vanished without a trace.|{a} ha desaparecido sin dejar rastro.
{a} was killed by a wolf.|Un lobo mató a {a}.
{a}, a council member, was killed by a wolf.|Un lobo mató a {a}, del consejo.
{a} was mauled by a bear.|Un oso mató a {a}.
{a}, a council member, was mauled by a bear.|Un oso mató a {a}, del consejo.
{a}, a council member, froze to death.|{a}, del consejo, murió de frío.
{a} succumbed to the fever.|{a} murió por la fiebre.
{a}, a council member, succumbed to the fever.|{a}, del consejo, murió por la fiebre.
{a} was lost at sea.|{a} se perdió en el mar.
{a} was killed in a raid.|{a} murió en un asalto.
{a}, a council member, was killed in a raid.|{a}, del consejo, murió en un asalto.
{a} fell in battle.|{a} cayó en combate.
{a}, a council member, fell in battle.|{a}, del consejo, cayó en combate.
{a} was killed in the unrest.|{a} murió en los disturbios.
{a}, a council member, starved.|{a}, del consejo, murió de hambre.
{a} passed away peacefully of old age.|{a} murió en paz, de viejo.
{a}, a council member, passed away peacefully of old age.|{a}, del consejo, murió en paz, de viejo.
{a} was killed by a tornado.|Un tornado mató a {a}.
{a} was killed by a meteor strike.|El impacto de un meteorito mató a {a}.
{a} was killed by an earthquake.|Un terremoto mató a {a}.
{a} drowned in the flood.|{a} se ahogó en la inundación.
{a}, a council member, was killed by a tornado.|Un tornado mató a {a}, del consejo.
{a}, a council member, was killed by a meteor strike.|El impacto de un meteorito mató a {a}, del consejo.
{a}, a council member, was killed by an earthquake.|Un terremoto mató a {a}, del consejo.
{a}, a council member, drowned in the flood.|{a}, del consejo, se ahogó en la inundación.
{a} died trapped in the wreckage after {b}.|{a} murió entre los escombros tras {b}.
{a} died of wounds from {b}.|{a} murió por las heridas de {b}.
{a} takes up work as a {b}.|{a} empieza a trabajar ({b}).
A new {a} is finished.|Nuevo edificio terminado ({a}).
{a} and {b} have become a couple.|{a} y {b} son ahora pareja.
A new field is ready for sowing.|Hay un campo nuevo listo para sembrar.
{a} and {b} shared stories of old friends.|{a} y {b} contaron historias de viejos amigos.
{a} has fulfilled a dream: {b}.|{a} ha cumplido un sueño: {b}.
{a} and {b} talked about {c}.|{a} y {b} hablaron de {c}.
{a} and {b} whispered about {c}.|{a} y {b} hablaron en voz baja de {c}.
{a} and {b} debated {c}.|{a} y {b} debatieron {c}.
{a} and {b} wondered what lies beyond the far hills.|{a} y {b} se preguntaron qué hay más allá de las colinas.
{a} and {b} argued late into the evening about why the stars move.|{a} y {b} discutieron hasta tarde sobre por qué se mueven las estrellas.
A storehouse is raised, so the village can keep more.|Se levanta un almacén: la aldea puede guardar más.
{a} is now counted a master of the trade.|{a} ya es maestro de su oficio.
Foxes have been seen at the edge of the meadows, after the rabbits.|Se han visto zorros junto a los prados, tras los conejos.
Foxes have come back, drawn by the rabbits.|Los zorros han vuelto, atraídos por los conejos.
{a} was given a public warning for stealing food.|{a} recibió una advertencia pública por robar comida.
{a} was given a public warning for assault.|{a} recibió una advertencia pública por agresión.
{a} was sentenced to two days of community labor for stealing food.|{a} debe hacer dos días de trabajo comunitario por robar comida.
{a} was sentenced to two days of community labor for assault.|{a} debe hacer dos días de trabajo comunitario por agresión.
{a} was put in the stocks for a day for stealing food.|{a} pasa un día en el cepo por robar comida.
{a} was put in the stocks for a day for assault.|{a} pasa un día en el cepo por agresión.
{a} has made a small fortune.|{a} ha reunido una pequeña fortuna.
{a} has come of age.|{a} ya es adulto.
{a} is now counted among the village elders.|{a} ya es uno de los ancianos de la aldea.
{a} has a large, lively family.|{a} tiene una familia grande y animada.
{a} returns from {b} with {c} loads of goods.|{a} vuelve de {b} con {c} cargas de bienes.
{a} returns from {b} with {c} loads of goods, old writings worth {d} knowledge.|{a} vuelve de {b} con {c} cargas de bienes y viejos escritos que valen {d} de conocimiento.
{a} returns from {b} with {c} loads of goods, strange stone nobody can name yet (it may be worth another look when we know more).|{a} vuelve de {b} con {c} cargas de bienes y una piedra extraña que nadie sabe nombrar todavía.
A workshop is finished.|Se termina un taller.
The crafts will work side by side now.|Los oficios trabajarán ahora codo con codo.
A wolf is attacking {a}!|¡Un lobo ataca a {a}!
A bear is attacking {a}!|¡Un oso ataca a {a}!
{a} is badly hurt.|{a} tiene heridas graves.
{a} has recovered and is back on their feet.|{a} se ha recuperado y vuelve a estar en pie.
A log cabin has been rebuilt as a timber-frame house.|Una cabaña de troncos es ahora una casa de entramado de madera.
A village square is laid out around a new well.|Se traza una plaza en torno a un pozo nuevo.
The village has a place to meet.|La aldea tiene un lugar para reunirse.
A bear has been seen in the far woods.|Se ha visto un oso en los bosques lejanos.
Keep the children close and do not walk alone at the edges.|Que los niños no se alejen y nadie camine solo por las afueras.
{a} is over.|Ha terminado: {a}.
Nobody died.|No murió nadie.
{a} wins a seat on the council.|{a} gana un puesto en el consejo.
A hunting lodge is built near the game trails.|Se construye un refugio de caza junto a los senderos.
The council reviews its decision to {a}: crime fell ({b} to {c} offences).|El consejo revisa su decisión ({a}): el delito bajó (de {b} a {c}).
The council reviews its decision to {a}: crime rose ({b} to {c} offences).|El consejo revisa su decisión ({a}): el delito subió (de {b} a {c}).
The council reviews its decision to {a}: crime held steady ({b} to {c} offences).|El consejo revisa su decisión ({a}): el delito sigue igual (de {b} a {c}).
A new dock is finished, and a fishing boat is launched.|Se termina un muelle nuevo y se bota una barca de pesca.
First contact with {a}: {b} relations.|Primer contacto con {a}: relaciones de tipo «{b}».
A new leader rises in {a}, more peaceable and open to friends than the last.|En {a} surge un nuevo líder, más pacífico y abierto que el anterior.
A new leader rises in {a}, harder and hungrier than the last.|En {a} surge un nuevo líder, más duro y ambicioso que el anterior.
Ships from {a} ({b}) drop anchor to trade.|Barcos de {a} ({b}) echan el ancla para comerciar.
An envoy from {a} arrives with greetings and a gift of {b}.|Un enviado de {a} llega con saludos y un regalo: {b}.
Aid sent to {a}; they will not forget it.|Ayuda enviada a {a}; no lo olvidarán.
A trade pact is sealed with {a}.|Se firma un pacto comercial con {a}.
A worn home has been pulled down and rebuilt on the same ground.|Una casa gastada se derriba y se reconstruye en el mismo lugar.
{a} brought the petition.|La petición la trajo {a}.
passed: the village should {a}.|aprobado: la aldea debe {a}.
rejected: the village should {a}.|rechazado: la aldea debe {a}.
{a} for, {b} against.|{a} a favor, {b} en contra.
{a} spoke for it.|{a} habló a favor.
{a} spoke for it, {b} against.|{a} habló a favor y {b} en contra.
, {a} against.|{a} habló en contra.
{a} argued for it.|{a} lo defendió.
{a} led the argument; {b} pledged their labour.|{a} lo defendió; {b} ofrecieron su trabajo.
{a} led the argument.|{a} lo defendió.
to study {a} next.|estudiar ahora: {a}.
to send an expedition to {a} to the {b}.|enviar una expedición a {a}, al {b}.
to send an expedition to {a}.|enviar una expedición a {a}.
not to send an expedition to {a} for now.|no enviar por ahora una expedición a {a}.
to raise a {a}, {b}.|levantar una obra ({a}).
to hold a feast for the village.|celebrar un banquete para la aldea.
to keep the budget as it is: public works first.|mantener el presupuesto: primero las obras públicas.
to send aid to {a}.|enviar ayuda a {a}.
to send help to {a}.|enviar ayuda a {a}.
to refuse the request for aid from {a}.|negar la ayuda que pide {a}.
to keep following the grown town.|seguir con el pueblo que creció solo.
to keep to the old ways.|mantener las viejas costumbres.
to greet {a} with a gift of food and firewood.|saludar a {a} con un regalo de comida y leña.
to agree a trade pact with {a}.|acordar un pacto comercial con {a}.
to tolerate {a}, the movement of {b}.|tolerar {a}, el movimiento de {b}.
not to found an outpost for now.|no fundar un puesto por ahora.
to hold off on any great project for now.|dejar las grandes obras para más adelante.
to allow a shrine for the village.|permitir un santuario en la aldea.
to back a craftsman’s new method, but it failed.|apoyar el nuevo método de un artesano, pero fracasó.
to back a craftsman’s new method.|apoyar el nuevo método de un artesano.
to send a wagon to {a} with goods to trade.|enviar a {a} un carro con bienes para comerciar.
to sell lessons in {a} to {b} for {c} coins.|vender lecciones ({a}) a {b} por {c} monedas.
to buy lessons in {a} from {b} for {c} coins.|comprar lecciones ({a}) a {b} por {c} monedas.
not to buy lessons in {a} from {b}.|no comprar lecciones ({a}) a {b}.
to build a cargo ship that carries {a} loads.|construir un barco de carga para {a} cargas.
Work begins on a cargo ship that carries {a} loads.|Empieza la construcción de un barco de carga para {a} cargas.
to curb crime, the council resolved to {a}.|contra el delito, el consejo decidió {a}.
The village has become a {a}. {x}|La aldea tiene ahora otro gobierno: {a}. {x}
The council has cleared a field the town no longer needs to make room for {a}.|El consejo ha despejado un campo que ya no hace falta para dejar sitio a {a}.
The council has cleared {a} homes to make room for {b}.|El consejo ha despejado {a} casas para dejar sitio a {b}.
The council has cleared a home to make room for {a}.|El consejo ha despejado una casa para dejar sitio a {a}.
The council has cleared a worn-out home to make room for {a}.|El consejo ha despejado una casa muy gastada para dejar sitio a {a}.
The council has found ground for {a}.|El consejo ha encontrado terreno para {a}.
Net +{a} coins, of which {b} went to the treasury.|Ganancia: {a} monedas, de las que {b} van al tesoro.
Net +{a} coins.|Ganancia: {a} monedas.
Net -{a} coins.|Pérdida: {a} monedas.
{a} took {b} and delivered {c}.|{a} se llevaron {b} y trajeron {c}.
{a} delivered {b}.|{a} trajeron {b}.
A sounding rocket climbs from the test range and falls back with the first readings of the upper air.|Un cohete de sondeo sube y vuelve con las primeras mediciones de la alta atmósfera.
The council has the old fields re-laid with the methods of the age, the oldest first.|El consejo renueva los campos viejos con los métodos de la época, empezando por los más antiguos.
{a} fields between the houses are no longer needed.|{a} campos entre las casas ya no hacen falta.
A field between the houses is no longer needed.|Un campo entre las casas ya no hace falta.
The ground is free for shops, parks and services.|El terreno queda libre para tiendas, parques y servicios.
The ground is free for the town.|El terreno queda libre para el pueblo.
An empty tower in the middle of town becomes offices: there is work for more clerks, planners and engineers.|Una torre vacía del centro se convierte en oficinas: hay trabajo para más empleados, planificadores e ingenieros.
Another empty tower becomes offices.|Otra torre vacía se convierte en oficinas.
A high-rise has been rebuilt as a arcology.|Una torre de viviendas es ahora una arcología.
The first satellite is in orbit.|El primer satélite está en órbita.
Its signal is heard in every house, and weather warnings begin to reach the fields.|Su señal se oye en todas las casas, y los avisos del tiempo empiezan a llegar a los campos.
A power station is finished.|Se termina una central eléctrica.
Wind and water will light the village.|El viento y el agua darán luz a la aldea.
New shops open their doors: bread, cloth, pots and gossip, all close to home.|Abren tiendas nuevas: pan, telas, vasijas y chismes, todo cerca de casa.
The first crew rides a rocket into orbit and comes home safe.|La primera tripulación llega a la órbita y vuelve sana y salva.
Nobody in the village works much that day.|Ese día casi nadie trabaja en la aldea.
The worn paths are paved and surfaced faster for a while.|Durante un tiempo los caminos gastados se pavimentan más rápido.
Everyday illness falls a little.|Las enfermedades comunes bajan un poco.
A quarry pit is opened in the hills; stone is cut out of the rock there.|Se abre una cantera en las colinas; allí se corta piedra de la roca.
A ferry opens: {a}.|Se abre un transbordador: {a}.
Piers on both shores, and a boat across the water every few minutes.|Embarcaderos en ambas orillas y un barco cada pocos minutos.
Scholars from {a} share their knowledge of {b}, in return for food and firewood.|Sabios de {a} comparten lo que saben ({b}) a cambio de comida y leña.
Scholars from {a} share their knowledge of {b} (a long step closer), in return for food and firewood.|Sabios de {a} comparten lo que saben ({b}, un gran paso adelante) a cambio de comida y leña.
{a} walk from {b} to settle here.|{a} vienen a pie desde {b} para vivir aquí.
{a} walks from {b} to settle here.|{a} viene a pie desde {b} para vivir aquí.
{a} sail from {b} to settle here.|{a} vienen en barco desde {b} para vivir aquí.
{a} sails from {b} to settle here.|{a} viene en barco desde {b} para vivir aquí.
A field in the middle of town is given up for a new one on the edge; the old ground is free for the town.|Un campo del centro se cambia por otro en las afueras; el terreno queda libre para el pueblo.
More newcomers come, and the village is no longer cut off by distance.|Llega más gente nueva, y la distancia ya no aísla la aldea.
Wagons from {a} ({b}) roll in to trade.|Llegan carros de {a} ({b}) para comerciar.
{a} takes up the scholar's life.|{a} se dedica al estudio.
{a} finally gets passage on a trading ship.|{a} por fin consigue sitio en un barco mercante.
A school opens its doors.|Una escuela abre sus puertas.
The children of the village will learn their letters here.|Aquí los niños de la aldea aprenderán a leer.
A hospital is opened.|Se inaugura un hospital.
The sick will be tended, and fevers will claim fewer lives.|Se cuidará a los enfermos, y las fiebres se llevarán menos vidas.
A theatre opens.|Abre un teatro.
Players and musicians will have a stage, and the evenings a little more colour.|Actores y músicos tendrán escenario, y las noches un poco más de color.
Public baths open, fed by the new waters.|Abren unos baños públicos con las nuevas aguas.
People will come to wash and talk.|La gente vendrá a lavarse y a charlar.
A fire station is ready.|Hay un parque de bomberos listo.
A fire in its district will be fought at once.|Un fuego en su barrio se combatirá enseguida.
A police station is opened.|Se abre una comisaría.
Its patrols will keep the peace.|Sus patrullas mantendrán la paz.
A telecom mast goes up on the heights.|Se levanta una antena en las alturas.
{a}'s plea for help was refused.|Se negó la ayuda que pedía {a}.
They were not pleased.|No les gustó nada.
The council marks an old home in {a} to be kept as it is.|El consejo señala una casa vieja en {a} para conservarla tal como está.
The village’s {a} found the {b}.|Nuevo gremio ({a}): {b}.
A stone granary is raised, so the village can keep more.|Se levanta un granero de piedra: la aldea puede guardar más.
A tavern opens its doors.|Una taberna abre sus puertas.
Evenings will be livelier.|Las noches serán más animadas.
A market square is opened.|Se abre un mercado.
Merchants will know where to find us.|Los mercaderes sabrán dónde encontrarnos.
A cobbled village square is finished, with a well at its heart.|Se termina una plaza empedrada con un pozo en el centro.
The workshop at the heart of town has moved out to cheaper ground; the old site is free for homes.|El taller del centro se ha mudado a un terreno más barato; el lugar queda libre para casas.
A worn home has been pulled down and rebuilt as a {a}.|Una casa gastada se derriba y se reconstruye ({a}).
A {a} has been rebuilt as a {b}.|Una casa cambia de estilo: antes {a}, ahora {b}.
They welcome questions and teach that faith should be lived, not imposed.|Admiten preguntas y enseñan que la fe se vive, no se impone.
A harbor town of merchants and ship-owners.|Un pueblo portuario de mercaderes y armadores.
The faithful are lifted every day, thefts fall, and rival creeds find a shared roof.|La fe anima cada día, bajan los robos y los credos rivales hallan un techo común.
Stores hold 120 more, and food spoils far more slowly.|Los almacenes guardan 120 más, y la comida se estropea mucho más despacio.
{a} people are sharing a roof against their nature.|{a} personas comparten techo a su pesar.
{a} people have no bed of their own.|{a} personas no tienen cama propia.
Unity is {a}: people no longer pull together.|La unidad es {a}: la gente ya no tira en la misma dirección.
Only {a} food is stored for {b} people ({c} each).|Solo hay {a} de comida para {b} personas ({c} por persona).
About {a} days left at the current rate.|Quedan unos {a} días al ritmo actual.
The village has fallen from {a} to {b} people in about a year.|La aldea ha bajado de {a} a {b} personas en cerca de un año.
The neighbours send a gift: {a}.|Los vecinos envían un regalo: {a}.
stay ready: the village leans toward a watch and stronger walls|estar listos: la aldea quiere guardia y muros más fuertes
{a} people are trapped under the wreckage.|{a} personas están atrapadas bajo los escombros.
{a} buildings were damaged and will need repairs.|{a} edificios quedaron dañados y necesitan reparaciones.
the village should {a}|la aldea debe {a}
the old stories|las viejas historias
the food stores|las reservas de comida
{a} and {b} worried about {c}.|{a} y {b} hablaron con preocupación de {c}.
the power station|la central eléctrica
the hospital|el hospital
the fire watch|los bomberos
the school|la escuela
the launch site|la plataforma de lanzamiento
the sowing|la siembra
the harvest|la cosecha
the long days|los días largos
the cold|el frío
the wolves|los lobos
how to build a stronger granary|cómo construir un granero más fuerte
welcome newcomers and let the village grow|recibir a los recién llegados y dejar que la aldea crezca
keep the village small and close-knit|seguir siendo pequeña y unida
make more time for rest, games and festivals|dejar más tiempo para el descanso, los juegos y las fiestas
put work and industry first|poner el trabajo y la producción por delante
enforce stricter justice|aplicar una justicia más estricta
show mercy and restore wrongdoers|tener piedad y recuperar a los culpables
organize a village watch|organizar una guardia
rely on goodwill, not guards|confiar en la buena voluntad, no en guardias
raise taxes so the village can afford more|subir los impuestos para que la aldea pueda permitirse más
keep taxes light and let people keep their earnings|mantener los impuestos bajos y que la gente conserve lo que gana
whether the village should keep growing|si la aldea debe seguir creciendo
how harshly wrongdoers should be punished|con qué dureza castigar a los culpables
whether to keep a watch against danger|si hace falta una guardia contra los peligros
how much of everyone's earnings the village should take|qué parte de lo que gana cada uno debe tomar la aldea
Work & leisure|Trabajo y descanso
Defense|Defensa
Taxes|Impuestos
to lead the village|dirigir la aldea
to win glory at the games|ganar gloria en los juegos
to belong to a close circle of friends|tener un grupo de buenos amigos
to have a family of their own|tener su propia familia
to understand the world and debate its great questions|comprender el mundo y debatir sus grandes preguntas
to become a master {a}|llegar a ser maestro ({a})
to have a shop of their own|tener su propia tienda
to become a scholar|llegar a ser sabio
to sit on the council|estar en el consejo
to raise a large family|criar una familia grande
to make their fortune|hacer fortuna
to sail far across the sea|navegar lejos por el mar
log cabin|cabaña de troncos
cabin|cabaña
timber-frame house|casa de entramado de madera
stone house|casa de piedra
brick house|casa de ladrillo
townhouse|casa adosada
high-rise|torre de viviendas
arcology|arcología
tower|torre
timber-framed buildings|de entramado de madera
stone buildings|de piedra
brick buildings|de ladrillo
townhouses|casas adosadas
apartment blocks|bloques de pisos
{a} people ({b} child, {c} adults)|{a} personas ({b} niño, {c} adultos)
{a} people ({b} children, {c} adults)|{a} personas ({b} niños, {c} adultos)
{a} people ({b} adults)|{a} personas ({b} adultos)
{a} plus {b} bundles of fine goods|{a} más {b} fardos de bienes finos
{a} bundles of fine goods|{a} fardos de bienes finos
{a} plus {b} bundle of fine goods|{a} más {b} fardo de bienes finos
{a} wood, {b} food|{a} de madera, {b} de comida
{a} stone, {b} food|{a} de piedra, {b} de comida
{a} wood|{a} de madera
{a} food|{a} de comida
{a} stone|{a} de piedra
{a} firewood|{a} de leña
{a} coins|{a} monedas
warm|cordial
friendly|amistoso
wary|receloso
cold|frío
settled on its own|se resolvió sola
ended badly|acabó mal
a wolf|un lobo
a bear|un oso
a disputed inheritance|una herencia disputada
an old insult|una vieja ofensa
a broken promise|una promesa rota
a few households that mean to stay|unas pocas familias que quieren quedarse
a village, with a place at the market and a name on the roads|una aldea con sitio en el mercado y nombre en los caminos
a town: neighbours now speak of it|un pueblo del que ya hablan los vecinos
a great city, the largest for many days around|una gran ciudad, la mayor en muchos días a la redonda
a metropolis: a place people cross the world to see|una metrópolis que la gente cruza el mundo para ver
ruins of an older people|las ruinas de un pueblo antiguo
a deep cave|una cueva profunda
an outcrop of dark stone|un afloramiento de piedra oscura
a buried hoard|un tesoro enterrado
an abandoned outpost|un puesto abandonado
a sunken wreck|un barco hundido
the wreck of one of our own ships|los restos de uno de nuestros barcos
rich fishing grounds|unas ricas aguas de pesca
a wreck in deep water|un naufragio en aguas profundas
ruins on the seabed|unas ruinas en el fondo del mar
a lost city seen from the air|una ciudad perdida vista desde el aire
a hoard uncovered by the low water|un tesoro que dejó ver el agua baja
whaling grounds|aguas de ballenas
the tornado|el tornado
the meteor|el meteorito
the meteor strike|el impacto del meteorito
the earthquake|el terremoto
the flood|la inundación
the great earthquake|el gran terremoto
a bear attack|el ataque de un oso
a wolf attack|el ataque de un lobo
an accident|un accidente
logging outpost|puesto de tala
quarry outpost|puesto de cantera
farming hamlet|caserío agrícola
fishing station|puesto de pesca
Stone Age|Edad de Piedra
Bronze Age|Edad del Bronce
Iron Age|Edad del Hierro
Classical Age|Edad Clásica
Medieval Age|Edad Media
Renaissance|Renacimiento
Gunpowder Age|Edad de la Pólvora
Industrial Age|Era Industrial
Modern Age|Era Moderna
Atomic Age|Era Atómica
Information Age|Era de la Información
keep a fire watch, so fewer blazes take hold|vigilar el fuego para que haya menos incendios
Storms|las tormentas
shelter the young crops, so storms flatten fewer fields|proteger los cultivos para perder menos campos
Fever|la fiebre
Hard winters|los inviernos duros
stack far more firewood before winter|apilar mucha más leña antes del invierno
Crime|el delito
go to cover at the first dark funnel|buscar refugio al ver el primer embudo oscuro
keep clear of walls when the ground shakes|alejarse de los muros cuando tiembla el suelo
leave the low ground early|dejar pronto las tierras bajas
Raids|los asaltos
Grown town|Pueblo que creció solo
Gridded town|Pueblo en cuadrícula
Square-centred town|Pueblo en torno a una plaza
Radial avenues|Avenidas radiales
Garden town|Pueblo jardín
Level the ground|Nivelar el terreno
bare rock beside the village levelled into house plots|roca junto a la aldea nivelada para casas
Drain the shore|Drenar la orilla
damp shore sand drained into firm meadow|arena húmeda convertida en prado firme
Cut terraces|Hacer terrazas
a rocky slope cut into terraced fields|una ladera rocosa cortada en terrazas de cultivo
Raise a dike|Levantar un dique
Reclaim a polder|Ganar un pólder
Move earth|Mover tierra
Fishing boat|Barca de pesca
Cargo ship|Barco de carga
Carrack|Carraca
River barge|Barcaza
Dock|Muelle
Quay|Embarcadero
Port|Puerto
merchants|mercaderes
scholars|sabios
farmers|granjeros
clansfolk|gente de clan
woodcutters|leñadores
hunters|cazadores
fishers|pescadores
miners|mineros
builders|constructores
Air|Aire
Water|Agua
Power|Energía
set a night watch|poner una guardia nocturna
enforce harsher penalties|aplicar penas más duras
have elders mediate feuds|que los ancianos medien en las disputas
share food with the hungry|compartir comida con quien pasa hambre
hold a community feast to lift spirits|celebrar un banquete para animar a todos
No strong creed has formed yet; the founders’ habits still rule.|Aún no hay un credo fuerte; mandan las costumbres de los fundadores.
One hard hand rules by fear.|Una mano dura gobierna con el miedo.
Work is driven and crime is cowed, but the people are bitter and learning suffers.|Se trabaja mucho y hay poco delito, pero la gente está amargada y se aprende menos.
Everything is held in common under firm direction.|Todo es común bajo una dirección firme.
Wealth is equal, trade is stifled, individualists chafe.|La riqueza es igual, el comercio se ahoga y los individualistas protestan.
The village works as one household, by consent.|La aldea trabaja como una sola casa, por acuerdo.
Fellowship is high; markets are small.|Hay mucha hermandad y mercados pequeños.
Shared faith binds the village.|Una fe común une la aldea.
Few crimes, many festivals, gentle spirits, and a cautious mind.|Pocos delitos, muchas fiestas, ánimo amable y mente prudente.
Priests and faith command the village.|Los sacerdotes y la fe mandan en la aldea.
Obedience and ritual are strong; questioning is not welcome.|Hay obediencia y rito; las preguntas no gustan.
Work, tools and output come first.|Primero, el trabajo y la producción.
Production and invention surge; rest and gentleness do not.|Crecen la producción y los inventos; el descanso y la amabilidad, no.
The village never really united.|La aldea nunca llegó a unirse.
Circles feud, councils stall, and every project is a struggle.|Los círculos se pelean, los consejos se atascan y toda obra cuesta.
Great Hall|Gran Salón
Library|Biblioteca
Bastion|Castillo
Monument|Monumento
Amphitheatre|Anfiteatro
Great Granary|Gran Granero
Temple|Templo
Foundry|Fundición
Barracks|Cuartel
Watchtower|Torre de vigilancia
Citadel|Ciudadela
Airport|Aeropuerto
Data centre|Centro de datos
Fusion plant|Planta de fusión
AI centre|Centro de IA
Launch site|Plataforma de lanzamiento
Lighthouse|Faro
Everything the villagers learn counts half again as much, so discoveries come sooner.|Todo lo que se aprende cuenta la mitad más, y los descubrimientos llegan antes.
The ranks drill faster, fight a quarter better, and can carry the best arms the village knows.|Las tropas se entrenan antes, luchan una cuarta parte mejor y llevan las mejores armas conocidas.
Raiders are seen long before they land: the defenders are readier and the raid is easier to beat.|A los saqueadores se les ve mucho antes: la defensa está más lista y es más fácil vencerlos.
Research gets a steady lift.|La investigación recibe un impulso constante.
It needs the power stations to keep running.|Necesita las centrales eléctricas en marcha.
The study of fusion can be finished once this stands.|Con esto se puede terminar el estudio de la fusión.
The study of artificial intelligence can be finished once this stands.|Con esto se puede terminar el estudio de la inteligencia artificial.
It needs a data centre and power.|Necesita un centro de datos y energía.
deer|ciervos
rabbits|conejos
foxes|zorros
bears|osos
wolves|lobos
north|norte
south|sur
east|este
west|oeste
north-east|noreste
north-west|noroeste
south-east|sureste
south-west|suroeste
Zealots|Fanáticos
Ascetics|Ascetas
Reformers|Reformadores
Hold a feast|Celebrar un banquete
Ration food|Racionar la comida
Smaller portions for 16 days: food lasts longer, but people grow irritable.|Raciones más pequeñas 16 días: la comida dura más, pero la gente se irrita.
More hands on food|Más manos para la comida
More hands on firewood|Más manos para la leña
For 16 days many more people cut wood.|Durante 16 días mucha más gente corta leña.
More hands on stone|Más manos para la piedra
Building drive|Campaña de obras
All hands|Todos a trabajar
For 10 days nobody idles: farming, hunting, fishing and wood all get the most hands.|Durante 10 días nadie descansa: campos, caza, pesca y madera reciben todas las manos.
Costs mood.|Baja el ánimo.
Send prospectors|Enviar prospectores
For 30 days prospectors look for new faces in the coal, oil, gas, clay, iron and peat workings and hurry the next expedition.|Durante 30 días los prospectores buscan nuevos frentes en las minas y aceleran la próxima expedición.
They may open a deposit that was thought spent.|Quizá abran un yacimiento que se creía agotado.
Call the muster|Llamar a las armas
For 16 days more villagers take up arms and gather faster.|Durante 16 días más aldeanos toman las armas y se reúnen antes.
Costs some food, and takes hands from their work.|Cuesta algo de comida y quita manos al trabajo.
Fortify|Fortificar
Raise a stronger watch and man the dock day and night: defence is up for a season, and the village is on alert.|Más guardia y el muelle vigilado día y noche: más defensa durante una estación, y la aldea en alerta.
Buy peace|Comprar la paz
Send tribute to the neighbour who threatens you most, so it holds its hand for a while.|Envía un tributo al vecino más amenazante para que se contenga un tiempo.
Costs food, firewood and stone.|Cuesta comida, leña y piedra.
Build defences|Construir defensas
Start the next defensive work: a watchtower first, then a barracks.|Empieza la siguiente defensa: primero una torre de vigilancia, luego un cuartel.
It takes many hands and days of work.|Lleva muchas manos y días de trabajo.
Save for the colony|Ahorrar para la colonia
For 24 days the treasury puts nothing into public works, so the coins for the colony ship pile up faster.|Durante 24 días el tesoro no gasta en obras públicas, y las monedas para la nave se juntan antes.
Send a supply ship now|Enviar ya una nave de suministros
A ship leaves for the colony at once with the parts and food it needs, paid for as usual: coins and stone for the parts.|Sale enseguida una nave con las piezas y la comida que hacen falta, pagada como siempre: monedas y piedra.
Build the launch site|Construir la plataforma de lanzamiento
Start the launch site at once, and clear ground for it if the town has none.|Empieza ya la plataforma y despeja terreno si no lo hay.
Ask: encourage families|Pedir: animar a las familias
The council may push its growth policy up, so more families raise children.|El consejo puede favorecer el crecimiento para que haya más niños.
Ask: less leisure, more work|Pedir: menos descanso, más trabajo
Ask: ease the laws|Pedir: suavizar las leyes
The council may loosen its strictness to calm the discontented.|El consejo puede ser menos estricto para calmar a los descontentos.
Ask: open reconciliation|Pedir: buscar la reconciliación
The council may open talks with those who are aggrieved.|El consejo puede hablar con los agraviados.
Everyone to the fire|Todos contra el fuego
For 2 days twice as many people carry water to each fire, from much further away.|Durante 2 días el doble de gente lleva agua a cada fuego, desde mucho más lejos.
Take shelter|Ponerse a cubierto
Move to high ground|Ir a tierras altas
People carry what food they can and leave the low streets early: less food spoils and fewer are swept away.|La gente se lleva la comida que puede y deja pronto las calles bajas: se pierde menos comida y menos gente.
Lasts 3 days.|Dura 3 días.
Search the ruins|Buscar entre los escombros
Fishing nets|Redes de pesca
Better tools|Mejores herramientas
Granaries|Graneros
Carpentry|Carpintería
Hunting lodges|Refugios de caza
Oral tradition|Tradición oral
Weaving|Tejido
Kinship customs|Lazos de familia
Hafted spears|Lanzas con mango
Pottery|Alfarería
Forestry|Silvicultura
Mining|Minería
Trade|Comercio
Boat-building|Construcción de barcas
Crop rotation|Rotación de cultivos
Masonry|Cantería
Herbal medicine|Medicina con hierbas
Bronze casting|Fundición de bronce
Irrigation|Riego
Chieftainship|Jefatura
Sky-watching|Observación del cielo
Levelling plots|Nivelar parcelas
Ironwork|Trabajo del hierro
The heavy plow|Arado pesado
Watchtowers|Torres de vigilancia
Navigation|Navegación
Writing|Escritura
Written law|Leyes escritas
Paved ways|Caminos pavimentados
Shipwrights|Astilleros
Iron armour|Armadura de hierro
Cisterns|Cisternas
Coinage|Moneda
Sea trade|Comercio marítimo
Aqueducts|Acueductos
Libraries|Bibliotecas
Civic assemblies|Asambleas cívicas
Drilled ranks|Tropas entrenadas
Cartography|Cartografía
Surgery|Cirugía
Terraced fields|Campos en terrazas
Drainage works|Obras de drenaje
Feudal bonds|Vínculos feudales
Guilds|Gremios
Water mills|Molinos de agua
Three-field system|Rotación en tres campos
Great cathedrals|Grandes catedrales
Universities|Universidades
Castle building|Construcción de castillos
Ocean-going ships|Barcos oceánicos
Banking|Banca
Hospitals|Hospitales
Canals|Canales
Siegecraft|Arte del asedio
Glassmaking|Vidrio
Printing|Imprenta
Renaissance architecture|Arquitectura renacentista
The compass|La brújula
Double-entry accounting|Contabilidad por partida doble
Anatomy|Anatomía
The experimental method|El método experimental
Land reclamation|Ganar tierra al mar
Selective breeding|Cría selectiva
Gunpowder|Pólvora
Muskets|Mosquetes
Bastion forts|Fuertes abaluartados
Diving bells|Campanas de buceo
The chronometer|El cronómetro
Blast furnaces|Altos hornos
Natural philosophy|Filosofía natural
Vaccination|Vacunas
Constitutional government|Gobierno constitucional
Fertilizer|Fertilizante
Ships of the line|Navíos de línea
Artillery|Artillería
Steam power|Fuerza del vapor
Railways|Ferrocarril
Steamships|Barcos de vapor
The telegraph|El telégrafo
Sanitation|Saneamiento
Steel|Acero
Mechanised farming|Agricultura mecanizada
Factories|Fábricas
Ironclads|Acorazados
Electricity|Electricidad
Steam dredging|Dragado a vapor
Public schools|Escuelas públicas
Combustion engines|Motores de combustión
Radio|La radio
Antibiotics|Antibióticos
Skyscrapers|Rascacielos
Hybrid crops|Cultivos híbridos
Mass production|Producción en masa
Computers|Ordenadores
Heavy earthmoving|Grandes movimientos de tierra
Container shipping|Transporte en contenedores
Sonar|El sonar
Aviation|Aviación
Nuclear physics|Física nuclear
Transistors|Transistores
Nuclear power|Energía nuclear
Jet aircraft|Aviones a reacción
Rocketry|Cohetes
Civil defence|Protección civil
Green revolution|Revolución verde
Crop protection|Protección de cultivos
Pivot irrigation|Riego por pivote
The cold chain|La cadena de frío
Prefabricated building|Construcción prefabricada
High-rise housing|Torres de viviendas
Highways|Autopistas
Television|Televisión
Mass immunisation|Vacunación masiva
Modern hospitals|Hospitales modernos
Deep-sea science|Ciencia de las profundidades
Human rights|Derechos humanos
The internet|Internet
Personal computers|Ordenadores personales
Mobile phones|Teléfonos móviles
Satellites|Satélites
Satellite navigation|Navegación por satélite
Robotics|Robótica
Fusion power|Energía de fusión
Automated farming|Agricultura automática
Genetic engineering|Ingeniería genética
Vertical farms|Granjas verticales
Biotechnology|Biotecnología
Telemedicine|Telemedicina
Smart city systems|Ciudad inteligente
Arcologies|Arcologías
Online commerce|Comercio en línea
Spaceflight|Vuelo espacial
Digital governance|Gobierno digital
Artificial intelligence|Inteligencia artificial
Orbital habitats|Hábitats en órbita
Off-world settlement|Asentamiento en otros mundos
Seedtime Festival|la Fiesta de la Siembra
Midsummer Games|los Juegos de Verano
Harvest Festival|la Fiesta de la Cosecha
Day of Devotion|el Día de la Devoción
Day of Rest|el Día del Descanso
Midwinter Feast|el Banquete de Invierno
{a} hamlet|caserío del {a}
{a} hamlet {b}|caserío {b} del {a}
Council: to rebuild the worn homes of {a}, a few at a time.|Consejo: reconstruir poco a poco las casas gastadas de {a}.
Row houses, {a}|Casas adosadas, {a}
to lay out the town as a {a}, {b}.|trazar el pueblo según un plan: {a}.
to build a port: cranes, customs sheds and a shipyard for carracks, with customs revenue on every trip.|construir un puerto con grúas, aduana y astillero, con ingresos en cada viaje.
Work begins on a port: cranes, customs sheds and a shipyard for carracks, with customs revenue on every trip.|Empiezan las obras de un puerto con grúas, aduana y astillero, con ingresos en cada viaje.
to set the budget to "public works first": half the income to public works, half wages, relief when food runs low.|poner primero las obras públicas: la mitad de los ingresos para obras, medio sueldo y ayuda si falta comida.
to set the budget to "balanced": a third of each day's income to public works, full wages, relief when food runs low.|un presupuesto equilibrado: un tercio de los ingresos para obras, sueldo completo y ayuda si falta comida.
{a} returns from {b} with {c} coins.|{a} vuelve de {b} con {c} monedas.
not to send an expedition to {a} to the {b} for now.|no enviar por ahora una expedición a {a}, al {b}.
your order: {a}|tu orden: {a}
not enough homes|faltan casas
fire in the village|fuego en la aldea
the village is divided|la aldea está dividida
food is running low|queda poca comida
not enough firewood for winter|falta leña para el invierno
population falling fast|la población baja deprisa
a plague is spreading|se extiende una plaga
a rival is closing in|un rival se acerca
many homes stand empty|muchas casas están vacías
the army is going hungry|el ejército pasa hambre
the village is poorly defended|la aldea está mal defendida
Hold a thousand coins in the treasury, and the village gets a feast, a lift in mood and renown that draws newcomers.|Junta mil monedas en el tesoro; la aldea recibe un banquete, mejor ánimo y una fama que atrae a gente nueva.
how much of life belongs to work and how much to rest|cuánto de la vida es para el trabajo y cuánto para el descanso
walking guide|guía de caminos
wood carver of toys|tallador de juguetes
herb seller|vendedor de hierbas
boat painter|pintor de barcas
hard|duro
gentle|amable
even-handed|justo
driven for power|ansioso de poder
content with little power|sin ansia de poder
Justice|Justicia
to become a master of their craft|llegar a ser maestro de su oficio
favor mercy and rehabilitation|preferir la piedad y la reinserción
Wolves|los lobos
They insist on one true way and press it on everyone.|Insisten en un único camino y lo imponen a todos.
They give up comfort and property to live simply together.|Renuncian a la comodidad y a los bienes para vivir juntos con sencillez.
A hill town of scribes, astronomers and tinkerers.|Un pueblo de colina con escribas, astrónomos e inventores.
A green island of orchards and wide fields.|Una isla verde de huertos y campos amplios.
A palisaded clan hold; proud, armed and watchful.|El fuerte de un clan: orgulloso, armado y vigilante.
Power is shared and answerable.|El poder se comparte y rinde cuentas.
Debate is lively and leaders can be voted out.|Se debate mucho y los líderes pueden perder el voto.
A strong ruler decides; most obey.|Decide un gobernante fuerte; la mayoría obedece.
Order and speed come at a price in freedom and mood.|El orden y la rapidez cuestan libertad y ánimo.
Trade and openness rule.|Mandan el comercio y la apertura.
Wealth, learning and visitors flow, and so does inequality.|Llegan riqueza, saber y visitantes, y también desigualdad.
a city, with quarters, a skyline and a name abroad|una ciudad con barrios, horizonte propio y fama fuera
keep deeper food reserves and plant more fields|guardar más comida y plantar más campos
tend the sick early, so outbreaks come milder and rarer|cuidar pronto a los enfermos para que haya menos brotes
take law and order more seriously|tomar más en serio la ley y el orden
keep a watch on the dock and stand ready to defend the village|vigilar el muelle y estar listos para defender la aldea
Wolves and raiders find the village harder to bother.|A lobos y saqueadores les cuesta más molestar a la aldea.
A feast, and a lift in mood.|Un banquete y mejor ánimo.
Everyone gathers at the fire tomorrow.|Mañana todos se reúnen junto al fuego.
Lifts mood and unity for a while.|Sube el ánimo y la unidad por un tiempo.
For 24 days many more people farm, hunt and fish.|Durante 24 días mucha más gente cultiva, caza y pesca.
For 16 days many more people quarry and mine stone.|Durante 16 días mucha más gente saca piedra.
For 20 days more builders are put on housing and the town builds well ahead of its needs.|Durante 20 días hay más constructores y el pueblo levanta casas por adelantado.
The council may cut back on rest days and leisure.|El consejo puede recortar los días de descanso.
For 3 days more people dig at every fallen house, and they come from the whole village.|Durante 3 días más gente de toda la aldea excava en cada casa caída.
Wolves come half as often, thefts and brawls fall by a third.|Los lobos vienen la mitad de veces; robos y peleas bajan un tercio.
A steady lift in mood, and newcomers are drawn to the village.|El ánimo sube y llega gente nueva a la aldea.
Holidays and games lift mood far more, for everyone in the village.|Las fiestas y los juegos animan mucho más a todos.
Every trade works about 8% faster, and new ideas come a little sooner.|Todos los oficios trabajan un 8 % más rápido y las ideas llegan un poco antes.
A standing garrison deters raiders, cows crime, and makes uprisings and coups far harder.|Una guarnición fija frena a los saqueadores, el delito y las revueltas.
Spaceflight, orbital habitats and off-world settlement can be finished once this stands.|Con esto se pueden terminar los estudios del espacio.
The deep fisheries recover faster, and trading ships come more often.|La pesca se recupera antes y los barcos mercantes vienen más.
Counting and tally|Cuentas y registros
Bows and archery|Arcos y flechas
Orchards and vineyards|Huertos y viñedos
Arches and vaults|Arcos y bóvedas
Kilns and brick|Hornos y ladrillo
Dikes and polders|Diques y pólderes
Lenses and telescopes|Lentes y telescopios
Wattle and daub|Paredes de barro y cañas
Philosophy and debate|Filosofía y debate
Welfare and public health|Bienestar y salud pública
Plastics and polymers|Plásticos y polímeros
Ecology and conservation|Ecología y conservación
Solar and wind power|Energía solar y eólica
Drones and cyber defence|Drones y ciberdefensa
Woven nets: every catch is larger.|Redes tejidas: más pesca cada vez.
Hardened axes and picks: work goes about 10% faster.|Hachas y picos endurecidos: el trabajo va un 10 % más rápido.
Raised, ventilated stores: each storehouse holds more and food spoils less.|Almacenes altos y ventilados: cabe más y la comida se estropea menos.
Joinery and framing: new cabins are timber-framed and sleep one more person; old cabins can be upgraded.|Ensambles y vigas: las cabañas nuevas alojan a una persona más y las viejas se pueden mejorar.
Smoking and drying meat: lodges near the game trails make hunts surer and shorten every trip.|Carne ahumada y seca: los refugios junto a los senderos acortan cada cacería.
Stories and songs carry what the old know down to the young: knowledge grows a little faster.|Cuentos y canciones pasan el saber a los jóvenes: se aprende un poco antes.
Plastered walls: buildings go up a little faster.|Paredes revocadas: se construye un poco más rápido.
Woven cloth and furs: warmer clothes, healthier winters.|Telas y pieles: ropa más cálida e inviernos más sanos.
Clear family bonds and duties: a calmer, steadier village.|Lazos y deberes claros: una aldea más tranquila.
Stone points on long shafts: hunters and guards fight surer.|Puntas de piedra en astas largas: cazadores y guardias luchan mejor.
Fired clay pots: grain and oil keep longer.|Vasijas cocidas: el grano y el aceite duran más.
Organized timber work: logging camps beside the forest cut about a quarter more wood and shorten every trip.|Tala organizada: los campamentos junto al bosque cortan una cuarta parte más.
Shafts and props: mining camps by the rock yield more stone, carry bigger loads and shorten every trip.|Pozos y puntales: las minas dan más piedra y cargas mayores.
Markets and visiting merchants: surplus goods can be swapped for what the village lacks.|Mercados y mercaderes: lo que sobra se cambia por lo que falta.
Hulls and oars: docks and fishing boats can reach deep water.|Cascos y remos: las barcas llegan a aguas profundas.
Resting and alternating fields: crops yield about a quarter more.|Campos que descansan y alternan: una cuarta parte más de cosecha.
Cut stone: new homes are stone and sleep two more people; roads are cobbled.|Piedra tallada: las casas nuevas alojan a dos personas más y los caminos se empiedran.
Healers and remedies: fevers and wounds are far less deadly.|Curanderos y remedios: fiebres y heridas matan mucho menos.
Copper and tin alloyed: sharper tools, and work goes faster.|Cobre y estaño: herramientas más afiladas y trabajo más rápido.
Ditches carry water to the fields: crops yield more.|Las acequias riegan los campos: más cosecha.
Tallies of grain, herds and debts: knowledge is kept, not just remembered.|Cuentas de grano, rebaños y deudas: el saber se guarda.
Recognised leaders settle disputes before they spread.|Unos jefes reconocidos resuelven las disputas a tiempo.
Bows from the shade of the wall: guards strike from a distance.|Arcos tras el muro: los guardias golpean de lejos.
Seasons and stars charted: farmers sow on time and sailors know their way.|Estaciones y estrellas anotadas: se siembra a tiempo y los marineros se orientan.
Spades and rakes level a house plot and drain a wet corner.|Palas y rastrillos nivelan una parcela y secan un rincón húmedo.
Iron edges: work speeds up again and hunters and fighters strike truer.|Filos de hierro: el trabajo se acelera y se golpea con más acierto.
Deep furrows: fields yield another quarter more.|Surcos profundos: otra cuarta parte más de cosecha.
Lookouts see danger early: wolves are met sooner by more fighters.|Los vigías ven pronto el peligro: más gente frena a los lobos.
Stars and landmarks: boats carry bigger catches and a second boat can work each dock.|Estrellas y referencias: más pesca y una segunda barca en cada muelle.
Marks on clay and papyrus: laws, accounts and lessons are written down.|Signos en barro y papiro: leyes, cuentas y lecciones por escrito.
The same rules for everyone, carved where all can see: fewer quarrels turn violent.|Las mismas reglas para todos, a la vista: menos peleas violentas.
Laid stone roads: carts and walkers move faster.|Caminos de piedra: carros y gente van más rápido.
Keeled hulls with iron fittings: ships carry more.|Cascos con quilla y hierro: los barcos cargan más.
Helmets and mail: guards survive blows that would have killed them.|Cascos y cota de malla: los guardias sobreviven a golpes mortales.
Stone tanks keep rainwater clean: fewer fevers.|Depósitos de piedra con agua limpia: menos fiebres.
Grafted fruit trees and vines: more food from the same land.|Frutales y vides injertados: más comida en la misma tierra.
Coins and a village treasury: trade earns money, the council sets taxes, and families can grow wealthy.|Monedas y un tesoro: el comercio da dinero, el consejo fija impuestos y las familias prosperan.
Harbor trade: merchant ships call at the docks with larger cargoes.|Comercio de puerto: barcos mercantes con cargas mayores.
Water carried over valleys on arches: cleaner, healthier town and quicker building.|Agua sobre arcos: un pueblo más limpio y sano, y obras más rápidas.
Spans of stone: bigger halls and sturdier bridges, faster building.|Arcos de piedra: salas más grandes, puentes más firmes y obras más rápidas.
Scrolls collected and copied: knowledge grows faster.|Rollos reunidos y copiados: el saber crece más rápido.
Open questions asked in public: ideas spread faster and the village is a little more content.|Preguntas en público: las ideas corren y la aldea está más contenta.
Citizens speak and vote on common matters.|Los ciudadanos hablan y votan sobre lo común.
Fighters trained to hold a line: guards are far steadier.|Tropas que mantienen la fila: una guardia mucho más firme.
Charts of coasts and currents: voyages go further and return surer.|Mapas de costas y corrientes: viajes más largos y seguros.
Cutting and stitching: wounds that killed now heal.|Cortar y coser: sanan heridas que antes mataban.
Hillsides cut into steps: poor slopes become fields.|Laderas en escalones: las cuestas pobres son campos.
Ditches and culverts drain marsh and wet ground: more land to build on.|Zanjas que secan el pantano: más terreno para construir.
Fired brick: sturdy, even walls.|Ladrillo cocido: muros firmes y rectos.
New homes are brick and sleep one more person.|Las casas nuevas son de ladrillo y alojan a una persona más.
Oaths of service and protection: a steadier, if harder, order.|Juramentos de servicio y protección: un orden más firme y más duro.
Crafts organised and trained: better work, better prices.|Oficios organizados: mejor trabajo y mejores precios.
The river turns the wheel: grinding and sawing without hands.|El río mueve la rueda: moler y serrar sin manos.
Two fields sown and one rested in turn: yields climb.|Dos campos sembrados y uno en reposo: sube la cosecha.
Soaring stone built over generations: faith, learning and pride.|Piedra que sube durante generaciones: fe, saber y orgullo.
Masters and students gather to argue and teach: knowledge races ahead.|Maestros y alumnos debaten y enseñan: el saber se dispara.
Keeps and curtain walls: a village that can hold out.|Torreones y murallas: una aldea que resiste.
High-sided ships that cross open sea.|Barcos altos que cruzan el mar abierto.
Loans and letters of credit: trade runs on trust.|Préstamos y cartas de crédito: comercio con confianza.
Houses for the sick: care that keeps people alive.|Casas para enfermos: cuidados que salvan vidas.
Cut waterways: water, goods and boats go where the land did not allow.|Vías de agua excavadas: agua, bienes y barcos llegan a todas partes.
Earth walls hold back the sea: land is won from shallow water.|Muros de tierra frenan el mar: se gana suelo.
Rams, towers and engines to break a wall.|Arietes, torres y máquinas para romper un muro.
Clear panes and lenses: lighter homes and new instruments.|Vidrios y lentes: casas con luz e instrumentos nuevos.
Books by the hundred: knowledge spreads as never before.|Libros a cientos: el saber corre como nunca.
Proportion, domes and grand squares: handsome townhouses and faster building.|Proporción, cúpulas y grandes plazas: casas hermosas y obras más rápidas.
A needle that always points: no voyage is lost for want of direction.|Una aguja que siempre señala: ningún viaje se pierde.
Every coin accounted for: trade gains are surer.|Cada moneda anotada: ganancias más seguras.
The body studied openly: surgeons work with confidence.|El cuerpo estudiado abiertamente: cirujanos más seguros.
Test every claim: discoveries follow each other.|Probarlo todo: un descubrimiento lleva a otro.
Pumps and polders turn shallows and marsh into fields.|Bombas y pólderes convierten el pantano en campos.
Better seed, better stock: yields rise again.|Mejor semilla y mejor ganado: sube la producción.
Black powder: a new, fearful way to fight.|Pólvora negra: una forma nueva y temible de luchar.
The far made near: stars, coasts and cells in sharp focus.|Lo lejano, cerca: estrellas, costas y células nítidas.
Shoulder guns: a line of guards outweighs a champion.|Armas de fuego: una fila de guardias vale más que un campeón.
Angled walls that cannons cannot easily break.|Muros en ángulo que los cañones no rompen con facilidad.
A weighted bell with air inside: people can work on the seabed.|Una campana con aire: se puede trabajar en el fondo del mar.
A clock that keeps time at sea: positions fixed at last.|Un reloj exacto en el mar: por fin se sabe la posición.
Iron in bulk: cheaper tools and better metal.|Hierro en cantidad: herramientas baratas y mejor metal.
Laws of motion and matter: engineering becomes a science.|Leyes del movimiento y la materia: la ingeniería ya es ciencia.
A small scratch against a great sickness.|Un pequeño pinchazo contra una gran enfermedad.
Rulers answerable to a standing assembly.|Gobernantes que responden ante una asamblea.
Bone, guano and lime: tired soil recovers quickly.|Hueso, guano y cal: el suelo cansado se recupera pronto.
Armed, fast and seaworthy: protection and carrying power.|Armados, rápidos y marineros: protección y carga.
Cannon that smash walls: defences change again.|Cañones que rompen muros: la defensa vuelve a cambiar.
Coal and water do the work of many hands.|El carbón y el agua hacen el trabajo de muchas manos.
Iron roads carry goods and people far and fast.|Caminos de hierro llevan lejos y rápido bienes y gente.
Ships that need no wind: faster, surer, bigger cargoes.|Barcos sin viento: más rápidos, seguros y cargados.
News in minutes: trade and learning speed up.|Noticias en minutos: comercio y saber se aceleran.
Sewers and clean water: epidemics fade.|Alcantarillas y agua limpia: menos epidemias.
Strong, cheap steel for tools, rails and frames.|Acero fuerte y barato para herramientas, raíles y estructuras.
Machines sow and reap: one farmer feeds many.|Las máquinas siembran y cosechan: un granjero alimenta a muchos.
Work gathered under one roof and one clock.|El trabajo, bajo un mismo techo y un mismo reloj.
Armoured, gun-armed ships.|Barcos blindados con cañones.
Tall, strong buildings: apartment blocks and big works.|Edificios altos y fuertes: bloques de pisos y grandes obras.
Machines that move mud and rock: harbours deepen and shores are remade.|Máquinas que mueven barro y roca: puertos más hondos y costas nuevas.
Every child taught to read: knowledge and order spread.|Todos los niños aprenden a leer: crecen el saber y el orden.
Compact engines power trucks, pumps and boats.|Motores pequeños mueven camiones, bombas y barcos.
Voices across the air.|Voces por el aire.
Infections that once killed are cured.|Se curan infecciones que antes mataban.
Towers of glass and steel: dense, tall cities.|Torres de vidrio y acero: ciudades densas y altas.
Bred for yield and hardiness.|Criados para rendir y resistir.
Assembly lines: more of everything.|Cadenas de montaje: más de todo.
A safety net: fewer fall through.|Una red de seguridad: menos gente queda fuera.
Machines that calculate and remember: knowledge no longer waits.|Máquinas que calculan y recuerdan: el saber ya no espera.
Mountains moved, harbours dug, rivers redirected: terrain bends to the city.|Montes movidos y ríos desviados: el terreno cede ante la ciudad.
Standard boxes, giant ships: trade on a vast scale.|Cajas iguales y barcos gigantes: comercio a gran escala.
Sound maps the seabed: wrecks and reefs are found.|El sonido dibuja el fondo del mar: aparecen naufragios y arrecifes.
Flight: the world shrinks and the sky becomes contested.|Volar: el mundo encoge y el cielo se disputa.
The atom is understood: a new kind of power and a new kind of fear.|Se entiende el átomo: una energía nueva y un miedo nuevo.
Tiny switches replace glass tubes: machines shrink and spread.|Interruptores diminutos: las máquinas encogen y se extienden.
Reactors boil water without coal: cheap power for cities, and a waste problem.|Reactores sin carbón: energía barata y un problema de residuos.
Light, cheap, mouldable: from pipes to packaging.|Ligeros, baratos y moldeables: de tuberías a envases.
Continents in hours: trade and travel across the whole map.|Continentes en horas: comercio y viajes por todo el mapa.
Rockets carry weapons and, one day, people beyond the sky.|Cohetes que llevan armas y, un día, personas más allá del cielo.
Shelters, sirens and plans: the village is ready for the worst.|Refugios, sirenas y planes: la aldea está lista para lo peor.
High-yield grain, fertiliser and irrigation together: harvests multiply.|Grano mejor, fertilizante y riego: las cosechas se multiplican.
Blight and pests are held back: fewer harvests are lost.|Se frenan las plagas: se pierden menos cosechas.
Great sprinkler arms water dry ground: farms thrive in drought.|Grandes brazos de riego: los campos aguantan la sequía.
Refrigerated stores and trucks: food keeps and travels.|Almacenes y camiones fríos: la comida dura y viaja.
Parts made in factories: homes rise in weeks.|Piezas hechas en fábricas: casas en semanas.
Whole districts stacked into towers: the first super habitations.|Barrios enteros en torres: las primeras superviviendas.
Wide roads for engines: goods and people move fast.|Vías anchas para motores: bienes y gente van rápido.
Pictures in every home: news, learning and a shared culture.|Imágenes en cada casa: noticias, saber y una cultura común.
Whole populations protected: old killers become rare.|Poblaciones enteras protegidas: las viejas plagas son raras.
Surgeons, wards and intensive care: more lives saved.|Cirujanos, salas y cuidados intensivos: más vidas salvadas.
Submersibles and trawlers reach the deep: new fisheries and finds.|Submarinos y arrastreros llegan al fondo: nueva pesca y hallazgos.
Everyone counts before the law: a fairer, calmer society.|Todos cuentan ante la ley: una sociedad más justa y tranquila.
Forests, fish and soil are seen as capital to keep: nature recovers faster.|Bosques, peces y suelo se cuidan: la naturaleza se recupera antes.
Every machine linked: knowledge, trade and gossip at the speed of light.|Todas las máquinas unidas: saber, comercio y chismes a la velocidad de la luz.
A computer on every desk: work and learning speed up.|Un ordenador en cada mesa: trabajo y estudio más rápidos.
A phone in every pocket: nobody is out of reach.|Un teléfono en cada bolsillo: nadie queda lejos.
Eyes and relays in orbit: weather, maps and signals from the sky.|Ojos y antenas en órbita: tiempo, mapas y señales desde el cielo.
Every ship, truck and plane knows exactly where it is.|Cada barco, camión y avión sabe exactamente dónde está.
Tireless arms and machines do the dull and dangerous work.|Brazos y máquinas hacen el trabajo aburrido y peligroso.
Power from sun and wind: clean, endless and cheap.|Energía del sol y del viento: limpia, inagotable y barata.
A small sun in a bottle: almost limitless power.|Un pequeño sol en una botella: energía casi sin límite.
Driverless tractors and drones tend every field: a few farmers feed a city.|Tractores sin conductor y drones: unos pocos granjeros alimentan una ciudad.
Crops designed to yield and endure: harvests beyond any earlier age.|Cultivos diseñados para rendir y resistir: cosechas nunca vistas.
Towers of crops under lamps: food grown in the city itself.|Torres de cultivos con lámparas: comida en la propia ciudad.
Designed medicines and gene therapy: many diseases end.|Medicinas a medida y terapia génica: se acaban muchas enfermedades.
A doctor on every screen: care reaches everyone.|Un médico en cada pantalla: el cuidado llega a todos.
Sensors steer traffic, power and water: cities run themselves.|Sensores que guían tráfico, energía y agua: la ciudad se gestiona sola.
Cities in a single structure: homes, farms, work and parks stacked into one.|Una ciudad en un solo edificio: casas, granjas, trabajo y parques.
Shops without walls: trade across the world from a screen.|Tiendas sin paredes: comercio mundial desde una pantalla.
Unmanned craft and guarded networks: defence without crowds of soldiers.|Naves sin tripulación y redes protegidas: defensa sin tantos soldados.
Crews and cargo reach orbit: the start of the space race.|Tripulación y carga llegan a la órbita: empieza la carrera espacial.
Services and votes online: government closer to its people.|Servicios y votos en línea: un gobierno más cercano.
Thinking machines: planning, research and the running of a city move far faster.|Máquinas que piensan: planes, investigación y ciudad van mucho más rápido.
Stations that stay in orbit: the first homes beyond the air.|Estaciones en órbita: las primeras casas más allá del aire.
Ships, habitats and sealed farms that can carry a colony to another world.|Naves, hábitats y granjas cerradas para llevar una colonia a otro mundo.
Free Council|Consejo Libre
Spiritual Commonwealth|Comunidad Espiritual
Fractured Town|Pueblo Dividido
Commune|Comuna
Authority|Autoridad
Community|Comunidad
Faith|Fe
Industry|Trabajo
Openness|Apertura
leads. Is {a}, {b} and {c}. {x}|dirige la aldea. Carácter: {a}, {b} y {c}. {x}
, {a}, {b}. {x}|, {a}, {b}. {x}
kind-hearted|de buen corazón
ruthless|despiadado
ambitious|ambicioso
content with little|se contenta con poco
steady|estable
deeply devout|muy devoto
devout|devoto
a doubter|escéptico
worldly|mundano
quietly believing|creyente discreto
Raised in a warm, loving home.|Creció en un hogar cálido.
Raised in an ordinary household.|Creció en un hogar corriente.
Raised in a hard home.|Creció en un hogar duro.
Councils are elected.|Los consejos se eligen.
{a} preaches.|{a} predica.
Last change {a}: {b} to {c} ⓘ|Último cambio, {a}: de {b} a {c} ⓘ
(reformers, embraced): {a} followers|(reformadores, bien vistos): {a} seguidores
(ascetics, embraced): {a} followers|(ascetas, bien vistos): {a} seguidores
Chief: {a}|Jefe: {a}
Councillor: {a}|Consejero: {a}
Steward: {a}|Administrador: {a}
Warden: {a}|Guardián: {a}
Speaker: {a}|Portavoz: {a}
Chief|Jefe
Councillor|Consejero
Steward|Administrador
Warden|Guardián
Speaker|Portavoz
Led by|Dirigido por
No circle leads; a coalition of independents. Approval {a}% · term ends|Ningún círculo dirige; coalición de independientes. Apoyo {a} % · el mandato termina
, pledged to {a}. Approval {b}% · term ends|, promete {a}. Apoyo {b} % · el mandato termina
· {a} elections held|· {a} elecciones celebradas
· {a} elections held · food relief|· {a} elecciones celebradas · ayuda con comida
balanced|equilibrado
Small and close|Pequeña y unida
favours|prefiere
leans|se inclina
more leisure|más descanso
Work first|El trabajo primero
More leisure|Más descanso
strict|estricto
Lenient|Tolerante
Strict|Estricto
watchful|vigilante
Trusting|Confiado
Watchful|Vigilante
Light taxes|Impuestos bajos
Heavy taxes|Impuestos altos
Decided {a}|Decidió {a}
Passed: the village should {a}.|Aprobado: la aldea debe {a}.
Rejected: the village should {a}.|Rechazado: la aldea debe {a}.
Who holds power|Quién tiene el poder
The council {a}%|El consejo {a} %
Faith {a}%|La fe {a} %
The people {a}%|El pueblo {a} %
{a} weddings · {b} funerals · {c} story nights|{a} bodas · {b} funerales · {c} noches de cuentos
{a} weddings · {b} funerals · {c} story nights · {d} plagues ({e} dead)|{a} bodas · {b} funerales · {c} noches de cuentos · {d} plagas ({e} muertos)
🤒 {a} ill, quarantined.|🤒 {a} enfermos en cuarentena.
No guilds yet (they need coinage and five in one trade).|Aún no hay gremios (hacen falta moneda y cinco personas de un mismo oficio).
Lessons sold {a} ({b} coins) · crafts lost to spies {c}, spies caught {d}|Lecciones vendidas {a} ({b} monedas) · oficios perdidos por espías {c}, espías descubiertos {d}
Outpost leaders: {w}|Jefes de los puestos: {w}
deaths in all|muertes en total
this year {a} · last year {b}|este año {a} · el año pasado {b}
this yr|este año
last yr|el pasado
Everyday illness|Enfermedad común
Fever season|Temporada de fiebres
Wolves and bears|Lobos y osos
Recorded by age: {a} children · {b} adults · {c} elders|Por edad: {a} niños · {b} adultos · {c} ancianos
Everyday illness is the main preventable cause.|La enfermedad común es la principal causa evitable.
Ordinary sickness and accidents among the crowd; health technology, medicine and good food bring it down.|Enfermedades y accidentes corrientes; bajan con sanidad, medicina y buena comida.
Earlier ({a})|Antes ({a})
Leading families|Familias principales
{a} people · owns {b}|{a} personas · posee {b}
ordinary standing|posición corriente
Feuds|Enemistades
against|contra
· a disputed inheritance · since|· una herencia disputada · desde
· an old grudge · since|· un viejo rencor · desde
an old grudge|un viejo rencor
Past feuds ({a})|Enemistades pasadas ({a})
· {a} · {b}–{c} · cooled with time|· {a} · {b}–{c} · se enfrió con el tiempo
· {a} · {b}–{c} · cooled, helped by the elders and the festivals|· {a} · {b}–{c} · se enfrió gracias a los ancianos y las fiestas
· {a} · {b}–{c} · settled by mediation|· {a} · {b}–{c} · se resolvió con mediación
Estates passed on|Herencias
Feuds so far|Enemistades hasta ahora
Mended|Resueltas
Pastimes enjoyed|Pasatiempos disfrutados
Feud {a}/{b} ended.|Terminó la enemistad {a}/{b}.
Feud: {a} and {b} ({c}).|Enemistad: {a} y {b} ({c}).
{a}'s estate passed to the village.|Los bienes de {a} pasan a la aldea.
No family quarrels at the moment.|Ahora no hay disputas entre familias.
{a} · fellowship and good feasts|{a} · amistad y buenos banquetes
{a} · learning and discovery|{a} · saber y descubrimientos
{a} · safety and a strong defence|{a} · seguridad y buena defensa
{a} · honest work and prosperity|{a} · trabajo honrado y prosperidad
{a} of {b} discoveries|{a} de {b} descubrimientos
{a} of the {b} needed in the {c} to reach the {d}.|{a} de los {b} necesarios en la {c} para llegar a la {d}.
The last age. {a} still to discover.|La última era. Quedan {a} por descubrir.
Studying|Estudiando
· sea & trade|· mar y comercio
Branches of knowledge|Ramas del saber
{a} · {b} open|{a} · {b} abiertos
Craft & metal|Oficios y metal
Sea & trade|Mar y comercio
Learning & faith|Saber y fe
Society & law|Sociedad y leyes
War & defence|Guerra y defensa
Medicine|Medicina
· led by {a}|· dirigido por {a}
· building|· en obras
Bartering|Trueque
no coins yet|aún sin monedas
{a} in store|{a} guardados
Next merchants expected around|Próximos mercaderes hacia
{a} landings|{a} embarcaderos
{a} fishing boats|{a} barcas de pesca
{a} fishing boats · {b} cargo ships|{a} barcas de pesca · {b} cargueros
The village is eager to trade abroad.|La aldea quiere comerciar fuera.
The village trades abroad when it pays. Best prospect: {a}.|La aldea comercia fuera cuando compensa. Mejor destino: {a}.
Wealth: median {a} coins · richest {w}|Riqueza: mediana de {a} monedas · más ricos: {w}
Standing route to|Ruta fija a
Trips made|Viajes hechos
Sold abroad|Vendido fuera
Bought abroad|Comprado fuera
Recent trips|Viajes recientes
{a} returns from {b} by wagon: sold {c}, brought home {d} (+{e} coins, {f} to the treasury).|{a} vuelve de {b} en carro: vendió {c} y trajo {d} (+{e} monedas, {f} al tesoro).
{a} returns from {b} by wagon: sold {c}, brought home {d} (+{e} coins).|{a} vuelve de {b} en carro: vendió {c} y trajo {d} (+{e} monedas).
{a} returns from {b} by wagon: sold {c}, brought home {d} (-{e} coins).|{a} vuelve de {b} en carro: vendió {c} y trajo {d} (−{e} monedas).
{a} returns from {b} by ship: sold {c}, brought home {d} (+{e} coins, {f} to the treasury).|{a} vuelve de {b} en barco: vendió {c} y trajo {d} (+{e} monedas, {f} al tesoro).
{a} returns from {b} by ship: sold {c}, brought home {d} (-{e} coins).|{a} vuelve de {b} en barco: vendió {c} y trajo {d} (−{e} monedas).
nothing|nada
Materials the later technologies need|Materiales para tecnologías futuras
✓ saltpetre|✓ salitre
✓ coal|✓ carbón
✓ copper|✓ cobre
✓ oil|✓ petróleo
✓ uranium|✓ uranio
· oil|· petróleo
· coal|· carbón
· copper|· cobre
· uranium|· uranio
· saltpetre|· salitre
Heard of, not yet visited ({a})|Se conocen, aún sin visitar ({a})
{a} tiles north|{a} casillas al norte
{a} tiles south|{a} casillas al sur
{a} tiles east|{a} casillas al este
{a} tiles west|{a} casillas al oeste
Returned|Volvieron
{a} returns from {b} with {c} loads of fish.|{a} vuelve de {b} con {c} cargas de pescado.
{a} returns from {b} with {c} coins, old writings worth {d} knowledge.|{a} vuelve de {b} con {c} monedas y viejos escritos que valen {d} de conocimiento.
{a} returns from {b} with {c} coins, a source of oil.|{a} vuelve de {b} con {c} monedas y una fuente de petróleo.
{a} returns from {b} with {c} coins, a source of coal.|{a} vuelve de {b} con {c} monedas y una fuente de carbón.
{a} returns from {b} with {c} coins, a source of copper.|{a} vuelve de {b} con {c} monedas y una fuente de cobre.
{a} expeditions returned · {b} lost · {c} old writings found|{a} expediciones de vuelta · {b} perdidas · {c} escritos antiguos hallados
{a} expeditions returned · {b} lost · {c} old writings found · {d} lessons bought|{a} expediciones de vuelta · {b} perdidas · {c} escritos antiguos hallados · {d} lecciones compradas
No project underway. The council weighs one when stores allow.|No hay ninguna obra en marcha. El consejo estudiará una cuando haya reservas.
{a} · town · {b} people|{a} · pueblo · {b} personas
{a} · hamlet · {b} people|{a} · caserío · {b} personas
{a} · village · {b} people|{a} · aldea · {b} personas
restless ({a}%)|inquieto ({a} %)
loyal ({a}%)|leal ({a} %)
by land · {a} tiles|por tierra · {a} casillas
by sea · {a} tiles|por mar · {a} casillas
Sent out|Enviados
Came home|Volvieron a casa
Recent|Reciente
{a} became a town.|{a} ya es un pueblo.
A load from {a} was lost on the way.|Se perdió por el camino una carga de {a}.
{a} · about {b} people|{a} · unas {b} personas
devoted (+{a})|muy amigos (+{a})
friendly (+{a})|amistosos (+{a})
warm (+{a})|cordiales (+{a})
friendship|amistad
no treaty|sin tratado
trade pact|pacto comercial
{a} · {b} day by boat · offers {c}|al {a} · {b} día en barco · ofrece {c}
{a} · {b} days by boat · offers {c}|al {a} · {b} días en barco · ofrece {c}
{a} · {b} day on foot · offers {c}|al {a} · {b} día a pie · ofrece {c}
{a} · {b} days on foot · offers {c}|al {a} · {b} días a pie · ofrece {c}
cheap grain and fruit|grano y fruta baratos
fine goods and fair prices|bienes finos y buenos precios
learning and new ideas|saber e ideas nuevas
protection (for a price) and ironwork|protección (con un precio) y trabajo del hierro
The town is still too small to map.|El pueblo aún es pequeño para un mapa.
Peace holds. Turn on|Hay paz. Activa
in Settings and hostile neighbours may attack the dock and the outposts, and the council may answer with soldiers.|en Ajustes y los vecinos hostiles podrán atacar el muelle y los puestos, y el consejo podrá responder con soldados.
a first scare|un primer susto
Hard times teach the village what to prepare for; the lessons fade slowly, and a library helps them last.|Los malos tiempos enseñan a prepararse; las lecciones se olvidan despacio, y una biblioteca ayuda a conservarlas.
Founded on|Fundado el
by {a}’s Party, who left in peace.|por el grupo de {a}, que se fue en paz.
A new leader rises in {a}, prouder and more warlike than the last.|En {a} surge un nuevo líder, más orgulloso y guerrero que el anterior.
{a} more lands may lie in the mist.|Puede haber {a} tierras más en la niebla.
Age of the village|Edad de la aldea
{a} years|{a} años
{a} years old|{a} años
{a} days old|{a} días
Born / died|Nacidos / muertos
Great works|Grandes obras
Peoples known|Pueblos conocidos
Outposts founded|Puestos fundados
Unrest events|Disturbios
Average mood {a}, inequality {b}, unity {c} over the whole run.|Ánimo medio {a}, desigualdad {b}, unidad {c} en toda la partida.
Overview|Resumen
Wealth & mood|Riqueza y ánimo
Regime|Gobierno
Policy|Política
Food stock|Reserva de comida
Average mood|Ánimo medio
{a}/yr|{a}/año
Cabins built|Cabañas construidas
Newcomers arrive|Recién llegados
Couples formed|Parejas formadas
Deaths (all)|Muertes (todas)
Died of old age|Muertos de viejos
Starved|Muertos de hambre
Died of fever|Muertos por fiebre
Died of everyday illness|Muertos por enfermedad común
Killed by wolves|Muertos por lobos
Dreams achieved|Sueños cumplidos
Fires|Incendios
Droughts|Sequías
Harsh winters|Inviernos duros
Fever outbreaks|Brotes de fiebre
Wolf attacks|Ataques de lobos
Famines|Hambrunas
Plagues|Plagas
Elections|Elecciones
Council decisions|Decisiones del consejo
Coups|Golpes de poder
Rival councils|Consejos rivales
Sects founded|Movimientos fundados
Guilds founded|Gremios fundados
Thefts|Robos
Trials|Juicios
Feuds begun|Enemistades nuevas
Feuds mended|Enemistades resueltas
Holidays|Fiestas
Weddings|Bodas
Funerals|Funerales
Concerns raised|Preocupaciones
Critical concerns|Preocupaciones críticas
Responses tried|Respuestas probadas
Overtime calls|Horas extra
Economy & expansion|Economía y expansión
Market deals|Tratos de mercado
Trading trips|Viajes comerciales
Ships built|Barcos construidos
Harbour upgrades|Mejoras del puerto
Lessons sold abroad|Lecciones vendidas fuera
Lessons bought from neighbours|Lecciones compradas a vecinos
Peoples discovered|Pueblos descubiertos
Terraform works done|Obras de terreno
Fish landed by the townsfolk|Pesca de la gente
Home plots made by clearing woodland|Parcelas ganadas al bosque
Fields made by clearing woodland|Campos ganados al bosque
Expeditions returned|Expediciones de vuelta
Sites heard of|Lugares conocidos
Jobs invented|Oficios inventados
Inventions that failed|Inventos fallidos
Discoveries|Descubrimientos
New ages|Eras nuevas
Great works finished|Grandes obras terminadas
Lessons learned|Lecciones aprendidas
Growth limits|Límites del crecimiento
Birth attempts by couples|Intentos de tener hijos
Conceptions|Embarazos
Stopped: already expecting|Frenado: ya espera un bebé
Stopped: too soon after a birth|Frenado: muy pronto tras un parto
Stopped: past fertile age|Frenado: edad avanzada
Stopped: too many young children at home|Frenado: muchos niños pequeños en casa
Stopped: food stores too low|Frenado: poca comida guardada
Stopped: chance (damping, policy, hardship)|Frenado: azar (freno, política, dificultad)
World records · {a}|Récords del mundo · {a}
Oldest villager|Persona más anciana
Tallest building|Edificio más alto
{a}, {b} years|{a}, {b} años
Records|Récords
Largest population|Mayor población
Most births in a year|Más nacimientos en un año
Most deaths in a year|Más muertes en un año
Happiest|El más feliz
Gloomiest|El más triste
Biggest food stock|Mayor reserva de comida
Firsts · {a}|Primeras veces · {a}
{a} is chosen Chief with {b} of {c} votes|{a} sale elegido como jefe con {b} de {c} votos
A friendship is sealed with {a}.|Se sella una amistad con {a}.
{a} opens a shop of their own.|{a} abre su propia tienda.
Talk of the village|De qué habla la aldea
thinks|piensa
says|dice
dreams|sueña
Daily summaries|Resúmenes diarios
Villager|Aldeano
of House {a}|de la casa {a}
Man · {a} · age {b} years (about {c} in human years)|Hombre · {a} · {b} años (unos {c} en años humanos)
Woman · {a} · age {b} years (about {c} in human years)|Mujer · {a} · {b} años (unos {c} en años humanos)
elder|anciano
adult|adulto
youth|joven
child|niño
infant|bebé
Timid|Tímido
Brave|Valiente
Curious|Curioso
Practical|Práctico
Kind|Amable
Gruff|Brusco
Reserved|Reservado
Gregarious|Sociable
Easygoing|Tranquilo
Hardworking|Trabajador
Character:|Carácter:
Mind|Mente
Nothing on their mind yet.|Aún no piensa en nada.
Energy {a}|Energía {a}
Health {a}|Salud {a}
Family & life|Familia y vida
Partner|Pareja
Children|Hijos
Home|Casa
{a} at {b}|{a} en {b}
Often found at|Suele estar en
Dream|Sueño
Hobby|Afición
angling|pesca con caña
gardening|jardinería
long walks|largos paseos
Standing|Posición
respected · means considerable|respetado · bastante dinero
Owns|Posee
none|nada
Coins: {a} (earned {b} in all)|Monedas: {a} (ganó {b} en total)
Work output|Trabajo hecho
{a} units gathered|{a} unidades recogidas
Bonds: {w}|Lazos: {w}
Opinions|Opiniones
Leisure|Descanso
Strict law|Ley estricta
Life story|Historia de su vida
Joined {a}.|Se unió a {a}.
Became friends with {a}.|Se hizo amigo de {a}.
Fell in love with {a}.|Se enamoró de {a}.
Became an elder of the village.|Ya es anciano de la aldea.
Lost their parent {a}.|Perdió a su padre o madre, {a}.
Lost {a}, their partner.|Perdió a su pareja, {a}.
Lost their child {a}.|Perdió a su hijo, {a}.
Lost their friend {a}.|Perdió a su amigo, {a}.
Inherited what {a} left from {b}.|Heredó lo que dejó {a}.
The feud between {a} and {b} faded away.|La enemistad entre {a} y {b} se apagó.
Dreams {a}.|Sueña con {a}.
Heading to bed|Se va a dormir
Holding on to each other|Se abrazan
click to pin|clic para fijar
with|con
Condition:|Estado:
Sound|Bueno
Good|Bueno
{a} hit points|{a} puntos de resistencia
Residents|Residentes
{a} living here · {b} beds|viven {a} · {b} camas
{a} years (≈{b})|{a} años (≈{b})
{a} days (≈{b})|{a} días (≈{b})
Details|Detalles
Built in|Construido en
Rebuilt|Reconstruido
Material|Material
{a} x {b} tiles|{a} x {b} casillas
Repairs|Reparaciones
Wear|Desgaste
{a}% a year|{a} % al año
Last event: rebuilt day {a}|Último suceso: reconstruido el día {a}
Last event: repaired on day {a}|Último suceso: reparado el día {a}
Last event: fire on day {a}|Último suceso: incendio el día {a}
Needs repair: builders will mend it when wood is available.|Necesita arreglo: lo harán cuando haya madera.
Food keeps in storehouses and granaries; firewood and stone stack in yards that grow with stores, logging camps and mines.|La comida se guarda en almacenes y graneros; la leña y la piedra, en patios que crecen con almacenes, campamentos y minas.
Usage|Uso
This season|Esta estación
Last season|La pasada
All time|Siempre
Popularity:|Popularidad:
About {a} visits a day. {b} villagers here right now:|Unas {a} visitas al día. Ahora hay {b} aldeanos:
About {a} sightseers a day. {b} villagers here right now:|Unos {a} curiosos al día. Ahora hay {b} aldeanos:
About {a} sightseers a day. {b} villager here right now:|Unos {a} curiosos al día. Ahora hay {b} aldeano:
Regulars:|Habituales:
Finished {a}. Championed by {b}; {c} pledged their labour.|Terminado: {a}. Lo impulsó {b}; {c} ofrecieron su trabajo.
Timber hall|Salón de madera
Village square|Plaza de la aldea
Field|Campo
Output|Producción
Output:|Producción:
fading|bajando
Bare soil, waiting to be sown.|Tierra desnuda, a la espera de siembra.
Crops growing: {a}%.|Cultivos creciendo: {a} %.
Soil:|Suelo:
rich|rico
Tilled soil and wooden fences|Tierra arada y vallas de madera
Timber frame|Entramado de madera
Power station|Central eléctrica
Steel, glass and concrete|Acero, vidrio y hormigón
Holding steady|estable
Growing|creciendo
Statistics ▸|Estadísticas ▸
all|todas
Ready-made starts.|Comienzos ya preparados.
Each one is a world seed with its settings, so you can also play it from the New world dialog.|Cada uno es una semilla con sus ajustes; también puedes jugarlo desde Mundo nuevo.
A quiet start|Un comienzo tranquilo
A small island, gentle seasons and room to learn the game.|Una isla pequeña, estaciones suaves y sitio para aprender.
The long winters|Los largos inviernos
A cold continent and thin harvests.|Un continente frío y cosechas escasas.
Hard, but a steady hand can keep everyone fed.|Difícil, pero con mano firme todos comen.
River country|Tierra de ríos
Rivers, bridges and barges.|Ríos, puentes y barcazas.
Trade and good crossings matter.|Importan el comercio y los buenos pasos.
Islands apart|Islas separadas
A chain of islands.|Una cadena de islas.
Boats, harbours and distant neighbours.|Barcos, puertos y vecinos lejanos.
The lake country|Tierra de lagos
Water everywhere, so homes and farms must be placed with care.|Agua por todas partes: casas y campos con cuidado.
Open minds|Mentes abiertas
A peninsula where knowledge comes more easily.|Una península donde el saber llega antes.
Watch how fast an age can turn.|Mira qué rápido cambia una era.
Island · Gentle|Isla · Suave
Continent · Harsh|Continente · Dura
River land · Normal|Tierra de ríos · Normal
Archipelago · Normal|Archipiélago · Normal
Lakeland · Normal|Tierra de lagos · Normal
Peninsula · Gentle · open knowledge|Península · Suave · saber abierto
About Village Sim|Acerca de Village Sim
What is new|Novedades
Something wrong?|¿Algo va mal?
This copies a report (the world line and diagnostics, no personal details) and opens the issue page.|Copia un informe (sin datos personales) y abre la página de incidencias.
Report a problem|Informar de un problema
Homepage|Página del proyecto
Changelog|Cambios
Manual|Manual
License|Licencia
Hat colour is the villager’s job|El color del sombrero indica el oficio
bare soil, waiting to be sown|tierra a la espera de siembra
crops growing (taller is nearer ripe)|cultivos creciendo (más altos, más maduros)
ripe, ready to harvest|maduros, listos para cosechar
villager|aldeano
selected villager, boat at sea, the view frame|aldeano elegido, barco en el mar, marco de la vista
wolf or bear|lobo u oso
neighbour village|aldea vecina
outpost|puesto
farm|campo
dock|muelle
road|camino
Event rings and the ⚑ flag|Anillos de sucesos y la bandera ⚑
small event|suceso pequeño
medium event|suceso mediano
big event|suceso grande
⚑ red: a serious concern|⚑ rojo: preocupación grave
⚑ calm: concerns are being handled|⚑ tranquilo: ya se atienden
Legend|Leyenda
Specialty buildings|Edificios especiales
The village raises these as great works when it can afford them; in Play you can commission them.|La aldea los levanta como grandes obras cuando puede; en Jugar puedes encargarlos.
Each has a large, lasting effect.|Cada uno tiene un efecto grande y duradero.
({a}, needs {b}+ people and {c}): {x}|({a}; hacen falta {b} personas y {c}): {x}
The council meets more often, approval rises, and feasts lift everyone’s mood.|El consejo se reúne más, sube el apoyo y los banquetes animan a todos.
Films come with the space age: the first rocket, a satellite, a probe, a crew, a station, a colony.|Las películas llegan con la era espacial: el primer cohete, un satélite, una sonda, una tripulación, una estación, una colonia.
The meteor struck, and water has filled the hole it left.|Cayó el meteorito, y el agua llenó el cráter.
make more time for rest, games and festivals and {a}|dejar más tiempo para el descanso, los juegos y las fiestas y {a}
keep taxes light and let people keep their earnings and {a}|mantener los impuestos bajos y {a}
welcome newcomers and let the village grow and {a}|recibir a los recién llegados y {a}
favor mercy and leniency|preferir la piedad
Talk of the village:|De qué habla la aldea:
to level the ground.|nivelar el terreno.
Light and power on a wire.|Luz y fuerza por un cable.
Concrete and steel frames|Estructuras de hormigón y acero
Lanes follow the old paths.|Las calles siguen los viejos senderos.
Straight streets and equal plots.|Calles rectas y parcelas iguales.
Relato: {x}|Relato: {x}
{a} was sentenced to two days of community labor|{a} debe hacer dos días de trabajo comunitario
{a} was given a public warning|{a} recibió una advertencia pública
{a} was put in the stocks for a day|{a} pasa un día en el cepo
Inherited {w} from {a}.|Heredó bienes de {a}.
Log storehouse|Almacén de troncos
peak {a}|máximo {a}
To an expectant mother|Para una futura madre
A deterministic village simulation that runs in your browser.|Una simulación de una aldea que funciona en tu navegador.
Free and open source (MIT).|Gratis y de código abierto (MIT).
Released under the MIT license.|Publicado con la licencia MIT.
The art and the music are drawn and generated in code; no outside fonts, pictures or audio files.|El arte y la música se dibujan y se crean con código; sin fuentes, imágenes ni sonidos de fuera.
The 3D view uses three.js (MIT license).|La vista 3D usa three.js (licencia MIT).
See your village in 3D (beta): press the 3D button or T, walk its streets, and watch real people, boats, trains and planes go by, from the first cabins to a city at night.|Mira tu aldea en 3D (beta): pulsa el botón 3D o la tecla T, pasea por sus calles y mira pasar gente, barcos, trenes y aviones, desde las primeras cabañas hasta una ciudad de noche.
There are achievements with points, a list of every film, songs that rest, and graves you can visit.|Hay logros con puntos, una lista de películas, canciones que descansan y tumbas que se pueden visitar.
The control bar keeps its place, the menu is clearer, and much more of the game speaks Spanish.|La barra se queda en su sitio, el menú es más claro y mucho más del juego está en español.
Makes power for electric hearths and lamps, enough for a few score of people.|Da energía para cocinas y lámparas, suficiente para unas decenas de personas.
It burns coal or oil, or nothing at all once wind and water are known.|Quema carbón o petróleo, o nada cuando se conocen el viento y el agua.
Short of fuel, it makes less and the village works a little slower.|Si falta combustible, produce menos y la aldea trabaja más despacio.
The village holds {a} food, {b} firewood and {c} stone of {d} food, {e} firewood and {f} stone it can keep.|La aldea guarda {a} de comida, {b} de leña y {c} de piedra; caben {d}, {e} y {f}.
Off — uses your Claude usage when on|Apagado; usa tu cuota de Claude cuando está activo
Claude writes the selected villager's thoughts|Claude escribe los pensamientos del aldeano elegido
off by default; uses your Claude usage|apagado al principio; usa tu cuota de Claude
Lets Claude make the council's and courts' decisions from options the simulation offers, based on each member's personality and opinions.|Permite que Claude decida por el consejo y los tribunales entre las opciones de la simulación, según el carácter de cada miembro.
If it is off or unavailable, the village's own rules decide.|Si está apagado, deciden las reglas de la aldea.
Not available here: this works on the published page, where the page can call Claude.|No disponible aquí: solo funciona en la página publicada.
1 person died; {a} homes and {b} storehouses were lost.|Murió 1 persona; se perdieron {a} casas y {b} almacenes.
{a} people died; {b} homes and {c} storehouses were lost.|Murieron {a} personas; se perdieron {b} casas y {c} almacenes.
Nobody died; {a} homes and {b} storehouses were lost.|No murió nadie; se perdieron {a} casas y {b} almacenes.
Nobody died; {a} homes, {b} storehouses and {c} other building were lost.|No murió nadie; se perdieron {a} casas, {b} almacenes y {c} edificio más.
Nobody died; {a} homes, {b} storehouses and {c} other buildings were lost.|No murió nadie; se perdieron {a} casas, {b} almacenes y {c} edificios más.
{a} people died; {b} homes, {c} storehouses and {d} other buildings were lost.|Murieron {a} personas; se perdieron {b} casas, {c} almacenes y {d} edificios más.
{a} people died; {b} homes, {c} storehouses and {d} other building were lost.|Murieron {a} personas; se perdieron {b} casas, {c} almacenes y {d} edificio más.
builder|constructor
hunter|cazador
fisher|pescador
farmer|granjero
miner|minero
woodcutter|leñador
· Classical Age|· Edad Clásica
· Information Age|· Era de la Información
The wider world|El mundo exterior
({a}% yield).|(rinde {a} %).
`;
const I18N_PAT = { list: null, memo: new Map() };
function i18nPatBuild() {
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  I18N_PAT.list = I18N_EVENTS.trim().split('\n').map(l => { const k = l.indexOf('|'), en = l.slice(0, k), es = l.slice(k + 1), slots = [], parts = en.split(/\{(\w)\}/); let r = '^', key = ''; parts.forEach((p, i) => { if (i & 1) { slots.push(p); r += p === 'x' || p === 'w' ? '(.+)' : '((?:(?!\\. ).)+?)' } else { r += esc(p); if (p.length > key.length) key = p } }); return { re: new RegExp(r + '$', 's'), slots, es, key, n: slots.length } });
  I18N_PAT.exact = new Map(I18N_PAT.list.filter(p => !p.n).map(p => [p.key, p.es])); I18N_PAT.list = I18N_PAT.list.filter(p => p.n).sort((a, b) => b.key.length - a.key.length);
}
/* a word or name inside a sentence: as it stands, then with a capital, then the two halves of "this and that" */
function i18nWord(v) {
  if (!I18N_PAT.list) i18nPatBuild(); { const e = I18N_PAT.exact.get(v) || I18N_PAT.exact.get(v.charAt(0).toUpperCase() + v.slice(1)); if (e) return /^[a-z]/.test(v) ? e.charAt(0).toLowerCase() + e.slice(1) : e }
  const t = i18nText(v); if (t !== v) return t; const c = v.charAt(0).toUpperCase() + v.slice(1); if (c !== v) { const u = i18nText(c); if (u !== c) return u.charAt(0).toLowerCase() + u.slice(1) }
  const a = / and /.exec(v); if (a) { const l = v.slice(0, a.index), r = v.slice(a.index + 5), x = i18nWord(l), y = i18nWord(r), ok = (p, q) => p !== q || !/^[a-z]/.test(p); if (ok(l, x) && ok(r, y)) return x + ' y ' + y }
  if (/^\d/.test(v) || /^[a-z]/.test(v)) { const o = i18nOne(v); if (o !== null) return o }        /* "120 wood", "to become a master hunter" */
  if (/^[Tt]he wagons of /.test(v)) return (v[0] === 'T' ? 'Los' : 'los') + ' carros de ' + v.slice(14); if (/^the [A-Z]/.test(v)) return v.slice(4); return v;
}
function i18nOne(s) { const e = I18N_PAT.exact.get(s); if (e) return e; for (const p of I18N_PAT.list) { if (!s.includes(p.key)) continue; const m = p.re.exec(s); if (!m) continue; let bad = false; const r = p.es.replace(/\{(\w)\}/g, (_, k) => { const v = m[p.slots.indexOf(k) + 1], t = k === 'w' ? v : k === 'x' ? i18nAll(v) : i18nWord(v); if (k === 'w') return v; if (t === null || t === v && /^(?:[a-z]|.*[,;] [a-z])/.test(v)) bad = true; return t }); if (!bad) return r.replace(/ y (?=H?[IÍ](?![ae]))/g, ' e ').replace(/\b(de|a) el (?=[a-zñ])/g, (_, q) => q === 'a' ? 'al ' : 'del ') } return null }
/* English sentence or sentences -> Spanish, or null when part of it is unknown */
function i18nPat(s) {
  if (I18N.lang !== 'es' || s.length < 3 || s.length > 700) return null; const M = I18N_PAT.memo; if (M.has(s)) return M.get(s); if (!I18N_PAT.list) i18nPatBuild(); if (M.size > 4000) M.clear(); M.set(s, null);
  const r = i18nAll(s); M.set(s, r); return r;
}
function i18nAll(s) {
  if (!I18N_PAT.list) i18nPatBuild(); let r = i18nOne(s); if (r === null) { const q = s.split(/(?<=[.!?]) (?=\S)/); if (q.length > 1) { const o = []; for (const x of q) { if (/^It opens: /.test(x) && o.length) continue;        /* a list of names after a discovery: the tree of knowledge shows it */
    let y = i18nOne(x); if (y === null) { const t = i18nText(x); y = t === x ? null : t } if (y === null) { o.length = 0; break } o.push(y) } if (o.length) r = o.join(' ') } else { const t = i18nText(s); if (t !== s) r = t } }
  return r;
}
/* the manual (How to play) in Spanish: keep it in step with HELP in helpui.js */
const HELP_ES = `
<h4>La idea</h4><p>Una pequeña aldea en su propia isla o costa. Mírala crecer desde un puñado de personas hasta ser un pueblo o una ciudad: campos, casas, comercio, ideas y disputas. Cada mundo nace de una semilla: la misma semilla da siempre la misma tierra. Para una semilla de una versión antigua, elige <b>Clásica</b> en Mundo nuevo → Avanzado → Tierra.</p>
<h4>Observar y Jugar</h4><p><b>Observar</b> lo deja todo en manos de la aldea. <b>Jugar</b> (el interruptor de abajo) te deja llevar el mando tanto como quieras. Puedes cambiar en cualquier momento sin perder nada.</p>
<h4>Moverse</h4><table class="ht"><tr><td></td><td><b>Ratón</b></td><td><b>Pantalla táctil</b></td></tr><tr><td>Mover el mapa</td><td>arrastrar, o WASD / flechas (Mayús para ir más rápido)</td><td>arrastrar</td></tr><tr><td>Acercar</td><td>rueda, + y −</td><td>dos dedos, o los botones + y −</td></tr><tr><td>Ver detalles</td><td>clic en una persona, animal, edificio o terreno</td><td>tocar</td></tr><tr><td>Pausa</td><td>Espacio, o el botón de pausa</td><td>el botón de pausa</td></tr><tr><td>Velocidad</td><td>[ ] o del 1 al 6, las flechas ◂ ▸, o clic en la velocidad</td><td>tocar la velocidad y elegir</td></tr><tr><td>Seguir a una persona</td><td>F, o Seguir en el Inspector</td><td>Seguir en el Inspector</td></tr><tr><td>La colonia</td><td>C, o su botón en la barra</td><td>su botón en la barra</td></tr><tr><td>Pantalla completa</td><td>X, o el menú</td><td>el menú (no en iPhone)</td></tr></table>
<p>Un clic o toque simple <b>solo selecciona</b>. Nunca da una orden por accidente.</p>
<h4>Dar órdenes (Jugar)</h4><ul><li><b>Elegir gente</b>: clic en una persona; Mayús y clic para añadir más, o Mayús y arrastrar un recuadro.</li><li><b>Dar una orden</b>: clic derecho en un árbol, roca, arbusto, obra o edificio dañado. En el teléfono, toca el lugar y pulsa la orden en el Inspector, o mantén pulsado el mapa para abrir un menú.</li><li>La barra sobre las herramientas tiene los trabajos comunes, y <b>Libre</b> los devuelve a la aldea.</li><li>Los niños no reciben órdenes. Los demás siguen comiendo, durmiendo y huyendo de los lobos.</li></ul>
<h4>Construir (Jugar)</h4><ul><li><b>Construir</b>: elige un edificio, muévelo por la hierba (verde se puede, rojo no, y dice por qué) y haz clic. En el teléfono, toca, arrastra y pulsa ✓. Durante unos segundos se puede deshacer.</li><li><b>Camino</b>: arrastra por el suelo. Cada casilla cuesta una piedra.</li><li><b>Zona</b>: pinta zonas de casas, campos, trabajo o servicios. La aldea construirá dentro cuando haya sitio.</li><li>Haz clic en una obra tuya, antes de que empiece, para cancelarla.</li></ul>
<h4>Vista 3D (beta)</h4><p>El botón <b>3D</b> (o T) muestra la misma aldea en 3D. Arrastra para mover; clic derecho o Mayús y arrastrar para girar e inclinar (también Q y E); la rueda acerca. En pantalla táctil, un dedo mueve y dos acercan y giran. Las herramientas de construcción, los mapas de color, las colonias, las películas y los momentos peligrosos usan la vista de píxeles y después vuelve la 3D. En Ajustes está el <b>Detalle en 3D</b>; Auto va bien en casi todos los dispositivos.</p>
<h4>Conviene saber</h4><p>Haz clic en una tumba para ver quién descansa allí. El menú tiene los <b>Logros</b> con puntos y <b>Ver de nuevo</b> para cada película. En el teléfono, toca la fecha para verla completa con la hora.</p>
<h4>Marcas en el mapa</h4><ul><li><b>Anillos</b>: algo ha pasado ahí. Azul claro es pequeño, <b>amarillo</b> mediano y rojo grande. El 📍 de la pestaña Sucesos lleva la vista al mismo lugar.</li><li><b>Bandera ⚑</b>: aparece cuando algo preocupa a la aldea y se vuelve roja si es grave. Ábrela para ver qué se puede hacer.</li><li><b>Minimapa</b>: haz clic para ir allí; los puntos rojos son lobos y osos.</li></ul>
<h4>Investigación y planes</h4><p><b>Investigación</b> muestra lo que se puede estudiar. Los interruptores de <b>Planes de la aldea</b> dicen qué decide todavía la aldea: edificios, investigación, trabajos y tesoro. Ámbar significa que mandas tú. Tus órdenes y obras van siempre primero.</p>
<h4>Velocidad y sonido</h4><p>Pulsa la velocidad para elegir de 1× a 100×, o <b>Máx.</b>, tan rápido como pueda tu equipo. La música está en <b>Ajustes</b>, y la tecla M la activa o la apaga; se crea en tu navegador mientras juegas.</p>
<h4>Películas y estadísticas</h4><p>Cada misión espacial y cada colonia tiene una película corta; <b>Espacio</b> la salta. En la tarjeta Historia, <b>Estadísticas ▸</b> abre una ventana grande con cifras y gráficos.</p>
<h4>Buscar y viajar en el tiempo</h4><p>En el menú, <b>Buscar…</b> (o la tecla <b>/</b>) encuentra una persona, un oficio o un edificio y te lleva allí. <b>Viaje en el tiempo…</b> avanza de una estación a diez años, o vuelve atrás: se guarda un punto al empezar cada año (los diez últimos) y otro antes de cada salto.</p>
<h4>La ciudad viva</h4><p>Al crecer, el pueblo deja los campos que no necesita y construye tiendas, parques, escuelas y hospitales. Pueden llegar un <b>transbordador</b>, un <b>ferrocarril</b>, autobuses y un aeropuerto. Con más de 160 personas, solo se sigue a algunas una por una; el resto es la <b>multitud</b>.</p>
<h4>Desastres</h4><p>Con Desastres activado, un tornado, un terremoto, una inundación o un meteorito llega más o menos cada quince o veinte años, nunca en los tres primeros. La gente se protege sola. Cuántos resultan heridos depende del aviso, de si dormían, de lo fuerte que es el edificio y de lo que la aldea ya ha vivido. Después rescatan a los atrapados, cuidan a los heridos, entierran a los muertos y reconstruyen. La lista ⚑ ofrece una orden que ayuda. Después la misma lista pregunta cómo reconstruir: <b>Casas de vuelta pronto</b> (antes en casa, pero más débiles la próxima vez) o <b>Reconstruir más fuerte</b> (más piedra y tiempo, mucho menos daño la próxima vez). Sin ninguna orden, todo se levanta como estaba.</p><p>También puedes provocar uno con el botón del meteorito: elige tipo y tamaño y haz clic en el mapa. Antes se guarda un punto para volver atrás.</p>
<h4>Cuando termina</h4><p>Una aldea termina cuando se va su último habitante o, con asaltos activados, si un pueblo más fuerte la absorbe tras una cuenta atrás. El informe final dice por qué y qué se pudo hacer. Puedes seguir mirando, repetir el mismo mundo o empezar otro.</p>
<h4>Ganar</h4><p>Una colonia en otro mundo avanza por pasos: se funda, se sostiene sola (aire, agua, comida, energía y taller) y luego llena su barra de independencia durante años. Cuando la barra está llena, la aldea gana. Otros pueblos compiten contigo; si uno llega antes, aún puedes ganar en segundo lugar. Conocer todas las tecnologías y llegar primero a las estrellas son victorias menores, y el juego continúa.</p>
<h4>Guardar</h4><p>El juego se guarda solo y sigue donde lo dejaste. En el menú, <b>Guardar</b> lo hace al momento y <b>Guardados</b> tiene hasta diez partidas con nombre, además de exportar e importar archivos. Al empezar otra aldea se conserva la anterior.</p>
<h4>Consejos</h4><ul><li>Primero la comida: un granero y unos campos antes que más casas.</li><li>Los caminos entre casas, almacenes y campos aceleran a todos.</li><li>La pausa es gratis: planea con calma.</li><li>Si algo va mal, Acerca de tiene un botón que copia un informe.</li></ul>`;
