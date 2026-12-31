// Reconoce personaje y universo a partir del nombre del producto (sin tildes y en minúsculas).
// Gana la primera línea que coincide: lo más específico va arriba. Personaje null = solo se sabe el universo.
(function () {
  const M = 'Marvel', D = 'DC', S = 'Star Wars', B = 'Dragon Ball', T = 'Transformers', Z = 'Zelda', H = 'Terror', K = 'Pokémon', E = 'Masters of the Universe';
  const LISTA = [
    [/mandalorian|din djarin/, 'The Mandalorian', S], [/grogu|the child|baby yoda/, 'Grogu', S], [/vader/, 'Darth Vader', S], [/maul\b/, 'Darth Maul', S],
    [/boba fett/, 'Boba Fett', S], [/luke skywalker|\bluke\b/, 'Luke Skywalker', S], [/anakin/, 'Anakin Skywalker', S], [/ahsoka/, 'Ahsoka Tano', S],
    [/kenobi|obi.?wan/, 'Obi-Wan Kenobi', S], [/grievous/, 'General Grievous', S], [/han solo/, 'Han Solo', S], [/\byoda\b/, 'Yoda', S], [/leia\b/, 'Leia', S], [/chewbacca/, 'Chewbacca', S],
    [/star wars|trooper|\bclone\b|\bfett\b|\bdarth\b|\bsith\b|\bjedi\b|r2.?d2|c.?3po|dooku|qui.?gon|mace windu|kylo|cad bane|commander (cody|rex|fox|wolffe|bly)|captain rex|starfighter|lightsaber|palpatine|padme|bo.?katan|\bandor\b|revan\b|bib fortuna|ventress|sabine wren|syndulla|greedo|\big.?11\b|jar jar|imperial (commando|remnant)|carson teva|heavy mando|capitan rex/, null, S],
    [/harley/, 'Harley Quinn', D], [/joker|guason/, 'Joker', D], [/catwoman|gatubela/, 'Catwoman', D], [/batgirl/, 'Batgirl', D], [/supergirl/, 'Supergirl', D], [/superman|clark kent/, 'Superman', D],
    [/wonder woman|mujer maravilla/, 'Wonder Woman', D], [/batman|bruce wayne|batmobile|batimovil/, 'Batman', D], [/\bbane\b/, 'Bane', D], [/penguin|pinguino/, 'El Pingüino', D], [/riddler/, 'Riddler', D],
    [/aquaman/, 'Aquaman', D], [/\bflash\b/, 'Flash', D], [/nightwing/, 'Nightwing', D], [/red hood/, 'Red Hood', D], [/\brobin\b/, 'Robin', D], [/green lantern|linterna verde/, 'Green Lantern', D], [/peacemaker/, 'Peacemaker', D],
    [/justice league|dark knight|arkham|black adam|deathstroke|darkseid|poison ivy|scarecrow|two.?face|krypto|doomsday|gotham|shazam|cyborg\b|bank robber|mr\.? freeze|general zod|lex luthor|john constantine|watchmen|rorschach|tumbler|bat.?pod|batarang|\blobo\b|hellbat|constantine|cheetah\b|hawkgirl|hawkman|blue beetle|bloodsport|king shark|killer croc|cosriders dc|red death/, null, D],
    [/venom/, 'Venom', M], [/green goblin|duende verde/, 'Green Goblin', M], [/miles (g\.? )?morales/, 'Miles Morales', M], [/spider.?man|peter parker|spider.?punk|hombre arana|iron spider|human spider/, 'Spider-Man', M], [/spider.?gwen|ghost.?spider/, 'Spider-Gwen', M],
    [/deadpool/, 'Deadpool', M], [/wolverine|\blogan\b/, 'Wolverine', M], [/captain america|capitan america|steve rogers/, 'Captain America', M], [/doctor doom|dr\.? doom|victor von doom/, 'Doctor Doom', M],
    [/iron ?man|tony stark|hulkbuster|war machine|\bmark ?([ivxl]+|\d+)\b|\bmk ?\d+/, 'Iron Man', M], [/thanos/, 'Thanos', M], [/\bthor\b/, 'Thor', M], [/\bhulk\b/, 'Hulk', M], [/scarlet witch|wanda/, 'Scarlet Witch', M],
    [/doctor strange|dr\.? strange/, 'Doctor Strange', M], [/black widow|natasha/, 'Black Widow', M], [/black panther/, 'Black Panther', M], [/daredevil/, 'Daredevil', M], [/punisher/, 'Punisher', M], [/galactus/, 'Galactus', M],
    [/cyclops/, 'Cyclops', M], [/magneto/, 'Magneto', M], [/moon knight/, 'Moon Knight', M], [/ghost rider/, 'Ghost Rider', M], [/loki\b/, 'Loki', M], [/groot/, 'Groot', M],
    [/marvel|avengers|endgame|infinity gauntlet|x.?men|gambit|\brogue\b|sabretooth|silver surfer|carnage|doc(tor)? ock|ant.?man|captain marvel|star.?lord|rocket raccoon|gamora|winter soldier|hawkeye|\bvision\b|\bultron\b|fantastic four|electro\b|sandman|mysterio|\bstorm\b|colossus|psylocke|\bblade\b(?! runner)|agatha|elektra|iron patriot|human torch|invisible woman|jean grey|kingpin|\bbishop\b|apocalypse|archangel|adam warlock|bucky|\bdrax\b|emma frost|\bhavok\b|\bhela\b|hobgoblin|iceman|juggernaut|clint barton|mystique|captain carter|octopus|ebony maw|cull obsidian|weapon.?x|kidpool|john walker|kitty pr|arc reactor|agamotto|dead strange|mister fantastic|the thing\b/, null, M],
    [/gohan/, 'Gohan', B], [/\bgoku|\bgokou|kakarot/, 'Goku', B], [/vegeta/, 'Vegeta', B], [/dragon ?ball|\btrunks\b|\bpiccolo\b|\bfrieza\b|freezer|\bbroly\b|majin|\bkrillin\b|shenron|\bgogeta\b|vegitto|vegito|saiyan|\bbuu\b|\bcell\b|beerus|bulma|gotenks|janemba|capsule corp|esferas|piccoro/, null, B],
    [/optimus/, 'Optimus Prime', T], [/megatron/, 'Megatron', T], [/bumblebee/, 'Bumblebee', T], [/transformers|starscream|grimlock|soundwave|galvatron/, null, T],
    [/skeletor/, 'Skeletor', E], [/he.?man\b/, 'He-Man', E], [/masters of the universe|motu\b|she.?ra|castle grayskull|\b200x\b|hordak|man.?at.?arms|battle ?cat|beast man|tri.?klops|\borko\b|teela|king hiss/, null, E],
    [/ganon/, 'Ganondorf', Z], [/\blink\b/, 'Link', Z], [/zelda|ocarina|hylian|majora|tears of the kingdom|breath of the wild|master sword|sheikah/, null, Z],
    [/pikachu/, 'Pikachu', K], [/gengar/, 'Gengar', K], [/charizard/, 'Charizard', K], [/pokemon|mewtwo|bulbasaur|squirtle|charmander|snorlax|eevee|lucario|poke ?ball/, null, K],
    [/chucky/, 'Chucky', H], [/michael myers/, 'Michael Myers', H], [/freddy krueger|\bfreddy\b/, 'Freddy Krueger', H], [/jason voorhees|\bjason\b/, 'Jason Voorhees', H], [/pennywise/, 'Pennywise', H], [/ghost ?face/, 'Ghostface', H],
    [/predator|depredador/, 'Predator', 'Alien y Predator'], [/\balien\b|xenomorph|big chap|\bripley\b|facehugger/, 'Alien', 'Alien y Predator'],
    [/annabelle|leatherface|pinhead|billy.*saw|saw puppet|hannibal|ash williams|frankenstein|bela lugosi|the nun\b|hellraiser|terrifier|art the clown/, null, H],
    [/buzz ?light/, 'Buzz Lightyear', 'Toy Story'], [/\bwoody\b/, 'Woody', 'Toy Story'], [/toy story/, null, 'Toy Story'],
    [/jack sparrow/, 'Jack Sparrow', 'Piratas del Caribe'], [/\bjinx\b/, 'Jinx', 'Arcane'], [/arcane|\bvi\b.*league/, null, 'Arcane'],
    [/john wick/, 'John Wick', 'John Wick'], [/robocop/, 'RoboCop', 'RoboCop'], [/godzilla/, 'Godzilla', 'Godzilla'], [/voltron/, 'Voltron', 'Voltron'], [/messi\b/, 'Messi', 'Fútbol'], [/cristiano ronaldo/, 'Cristiano Ronaldo', 'Fútbol'],
    [/marty mcfly|doc brown|delorean|back to the future|volver al futuro/, null, 'Volver al Futuro'], [/gandalf/, 'Gandalf', 'El Señor de los Anillos'], [/lord of the rings|aragorn|legolas|frodo|sauron|gollum|nazgul|gimli/, null, 'El Señor de los Anillos'],
    [/harry potter/, 'Harry Potter', 'Harry Potter'], [/snape|dumbledore|voldemort|hermione|hogwarts|hagrid/, null, 'Harry Potter'], [/terminator|t.?800|t.?1000|sarah connor|endoskeleton/, null, 'Terminator'],
    [/\brocky\b(?! horror)|balboa|apollo creed|ivan drago/, null, 'Rocky'], [/thundercats|lion.?o\b|mumm.?ra/, null, 'ThunderCats'], [/ninja turtle|tortugas? ninja|tmnt|donatello|michelangelo|michaelangelo|casey jones|krang|april o|splinter|leonardo|raphael|shredder/, null, 'Tortugas Ninja'],
    [/kratos|god of war/, 'Kratos', 'God of War'], [/geralt|witcher|\bciri\b/, null, 'The Witcher'], [/\bmario\b|luigi|bowser|yoshi/, null, 'Super Mario'], [/sonic\b/, 'Sonic', 'Sonic'], [/asuka|evangelion|\beva.?\d|rei ayanami|shinji/, null, 'Evangelion'],
    [/saint seiya|caballeros? del zodiaco|myth cloth|\bshun\b|shiryu|\bikki\b|camus|dohko|aries mu|gemini saga|\bshaka\b/, null, 'Saint Seiya'], [/naruto|sasuke|itachi|kakashi|kisame|sasori|deidara|jiraiya|\bkonan\b/, null, 'Naruto'], [/luffy|one piece|\bzoro\b/, null, 'One Piece'], [/power ranger|megazord/, null, 'Power Rangers'], [/ghostbuster|cazafantasmas|ecto.?1/, null, 'Ghostbusters'],
    [/monster high|skullector|draculaura|frankie stein|clawdeen|clio de nile|cleo de nile/, null, 'Monster High'], [/last of us|\bjoel\b|\bclicker\b/, null, 'The Last of Us'], [/leon kennedy|ada wong|claire redfield|jill valentine|resident evil/, null, 'Resident Evil'],
    [/cammy|chun.?li|\bjuri\b|street fighter/, null, 'Street Fighter'], [/attack on titan|\beren\b|(armored|colossal) titan/, null, 'Attack on Titan'], [/jurassic|t.?rex\b|dennis nedry/, null, 'Jurassic Park'], [/gremlin|mogwai|\bgizmo\b/, null, 'Gremlins'],
    [/james bond/, 'James Bond', 'James Bond'], [/heisenberg|gus fring|breaking bad/, null, 'Breaking Bad'], [/crash bandi/, 'Crash Bandicoot', 'Crash Bandicoot'], [/mazinger/, 'Mazinger Z', 'Mazinger Z'], [/indiana jones/, 'Indiana Jones', 'Indiana Jones'],
    [/stitch|cinderella|aladdin|disney|goofy|ursula|evil queen|mickey/, null, 'Disney'], [/jack skellington|nightmare before christmas|corpse bride|beetlejuice|edward scissorhands/, null, 'Tim Burton'], [/ichigo/, null, 'Bleach'], [/game of thrones|jon snow|brienne|daenerys/, null, 'Game of Thrones'],
  ];
  const limpio = t => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  globalThis.uvPersonaje = nombre => {
    const t = limpio(nombre);
    const x = LISTA.find(l => l[0].test(t));
    return x ? { personaje: x[1], universo: x[2] } : null;
  };
  // Se cargan como pedidos pero no son figuras: muebles, vitrinas, cartas, ropa, abonos, envíos.
  const OTROS = /\bmuebles?\b|\bdetolf\b|\bvitrinas?\b|\brepisa|\bestante|\d ?uv ?\d|\buv ?\d\b|display case|\bbases? (de|giratoria)|\babono\b|^envio\b|\b(etb|upc|tcg)\b|booster (box|bundle|pack)|\bcartas\b|\bcamis(ola|eta)s?\b|\bchaqueta\b|\bbata\b|\bcinturon\b|cleaning kit|panini|donruss/;
  globalThis.uvNoEsFigura = nombre => OTROS.test(limpio(nombre));
})();
