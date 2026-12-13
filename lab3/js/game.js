// 1. SIMBOLICKE KONSTANTE (parametri igre)

// broj cigli i broj stupaca -> broj redaka se izvodi iz njih (50 / 10 = 5 redaka)
const BRICK_COUNT = 50;
const BRICK_COLUMNS = 10;
const BRICK_ROWS = BRICK_COUNT / BRICK_COLUMNS;

// pocetna brzina loptice u pikselima po sekundi
const INITIAL_BALL_SPEED = 360;
// faktor povecanja brzine kada loptica udari u kut cigle i gornja granica brzine
const CORNER_SPEED_FACTOR = 1.15;
const MAX_BALL_SPEED = 720;

// dimenzije cigli i razmaci medju ciglama
const BRICK_WIDTH = 60;
const BRICK_HEIGHT = 20;
const BRICK_GAP_X = 30;
const BRICK_GAP_Y = 15;
// udaljenost prvog retka cigli od gornjeg ruba Canvasa (ispod bodova)
const BRICK_OFFSET_TOP = 70;

// RGB boje cigli po redcima (iz uputa)
const BRICK_ROW_COLORS = [
	[153, 51, 0], // 1. red - smedje
	[255, 0, 0], // 2. red - crveno
	[255, 153, 204], // 3. red - ruzicasto
	[0, 255, 0], // 4. red - zeleno
	[255, 255, 153], // 5. red - zuto
];

// palica: dimenzije, brzina pomicanja, udaljenost od dna i boja
const PADDLE_WIDTH = 100;
const PADDLE_HEIGHT = 14;
const PADDLE_SPEED = 520;
const PADDLE_OFFSET_BOTTOM = 40;
const PADDLE_COLOR = [220, 220, 220];

// loptica: mali kvadrat sive boje
const BALL_SIZE = 10;
const BALL_COLOR = [235, 235, 235];

// najveci kut odbijanja od palice (mjereno od okomice) kada loptica udari u sam rub palice
const MAX_PADDLE_BOUNCE_ANGLE = Math.PI / 3; // 60 stupnjeva je pi/3 radijana

// najveci pomak loptice u jednom stepu igre (sprijecava da ne prode kroz ciglu)
const MAX_SUBSTEP_DISTANCE = 4;

// fontovi i boje tekstova (prema zadatku)
const TITLE_FONT = "bold 36px Helvetica, Verdana, sans-serif";
const SUBTITLE_FONT = "italic bold 18px Helvetica, Verdana, sans-serif";
const END_MESSAGE_FONT = "bold 40px Helvetica, Verdana, sans-serif";
const SCORE_FONT = "bold 16px Verdana, Helvetica, sans-serif";
const TITLE_FONT_SIZE = 36;
const TITLE_SUBTITLE_GAP = 10; // okomiti razmak izmedu naslova "BREAKOUT" i "Press SPACE to begin"

// polozaj prikaza bodova (strogo definiran zadatkom)
const SCORE_MARGIN_LEFT = 20; // trenutni bodovi: 20 px od lijevog ruba, align left
const BEST_MARGIN_RIGHT = 100; // maksimalni bodovi: 100 px od desnog ruba, align right
const SCORE_MARGIN_TOP = 20; // oba teksta: 20 px od gornjeg ruba

// kljuc pod kojim se najbolji rezultat sprema u localStorage
const BEST_SCORE_STORAGE_KEY = "breakout_best_score";

// Moguca stanja igre
const GameState = Object.freeze({
	//freeze da ne mozemo mijenjati objekt
	START: "start",
	PLAYING: "playing",
	GAME_OVER: "gameOver",
	WIN: "win",
});

// 2. CANVAS I KONTEKST ISCRTAVANJA
// dohvacanje Canvas elementa iz DOM-a i njegovog 2D konteksta iscrtavanja
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// dimenzije Canvasa
const CANVAS_WIDTH = canvas.width;
const CANVAS_HEIGHT = canvas.height;

// 3. STANJE IGRE (varijable)
let state = GameState.START; // pocetak igre
let bricks = []; // polje objekata cigli {x, y, width, height, color, alive}
let paddle = null; // objekt palice {x, y, width, height}
let ball = null; // objekt loptice {x, y, size, vx, vy}
let score = 0; // trenutni broj bodova
let bestScore = loadBestScore(); // najbolji rezultat (ucitan iz localStorage)
let lastFrameTime = null; // vrijeme prethodnog koraka animacije (ms)

// stanje tipki za pomicanje palice (true dok je tipka pritisnuta)
const keys = { left: false, right: false };

// 4. WEB STORAGE API - best score
//jel opce imamo storeage?
function isStorageAvailable() {
	try {
		return typeof Storage !== "undefined" && window.localStorage !== null;
	} catch {
		return false;
	}
}

//dobivanje bestScorea
function loadBestScore() {
	if (!isStorageAvailable()) {
		return 0;
	}
	try {
		const stored = parseInt(localStorage.getItem(BEST_SCORE_STORAGE_KEY), 10); //10 je baza, dekadska
		return Number.isNaN(stored) ? 0 : stored;
	} catch {
		return 0;
	}
}

//spremanje bestScorea
function saveBestScore(value) {
	if (!isStorageAvailable()) {
		return;
	}
	try {
		localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(value));
	} catch (e) {
		console.warn("Spremanje rezultata nije uspjelo:", e);
	}
}

// 5. STVARANJE OBJEKATA IGRE
//kreiranje cigli
function createBricks() {
	const result = [];
	// ukupna sirina svih stupaca s razmacima - koristi se za vodoravno centriranje
	const totalWidth =
		BRICK_COLUMNS * BRICK_WIDTH + (BRICK_COLUMNS - 1) * BRICK_GAP_X; //9 razmaka + 10cigli
	const offsetLeft = (CANVAS_WIDTH - totalWidth) / 2;

	for (let row = 0; row < BRICK_ROWS; row++) {
		for (let col = 0; col < BRICK_COLUMNS; col++) {
			result.push({
				x: offsetLeft + col * (BRICK_WIDTH + BRICK_GAP_X),
				y: BRICK_OFFSET_TOP + row * (BRICK_HEIGHT + BRICK_GAP_Y),
				width: BRICK_WIDTH,
				height: BRICK_HEIGHT,
				color: BRICK_ROW_COLORS[row],
				alive: true, // false nakon sto je cigla razbijena (vise se ne crta i ne sudara)
			});
		}
	}
	return result; //finalno, sve cigle
}

//kreiramo paddle
function createPaddle() {
	return {
		x: (CANVAS_WIDTH - PADDLE_WIDTH) / 2,
		y: CANVAS_HEIGHT - PADDLE_OFFSET_BOTTOM - PADDLE_HEIGHT, //640 - 40 - 14
		width: PADDLE_WIDTH,
		height: PADDLE_HEIGHT,
	};
}
//kreiranje loptice
function createBall(paddle) {
	const direction = Math.random() < 0.5 ? -1 : 1; // -1 = lijevo, 1 = desno
	const component = INITIAL_BALL_SPEED * Math.cos(Math.PI / 4); // brzina po osi za kut od 45°
	return {
		x: paddle.x + paddle.width / 2 - BALL_SIZE / 2, //da sredina loptice bude na sredini palice
		y: paddle.y - BALL_SIZE,
		size: BALL_SIZE,
		vx: direction * component, // vodoravna komponenta brzine (px/s)
		vy: -component, // okomita komponenta brzine (negativno = prema gore)
	};
}

//pocetak igre, postavljanje pocetnih stanja/parametara
function startGame() {
	bricks = createBricks();
	paddle = createPaddle();
	ball = createBall(paddle);
	score = 0;
	state = GameState.PLAYING;
}

//kraj igre, ili loptica ispala ili smo winali
function endGame(endState) {
	state = endState; //globalno stanje igre, start, plaiyng, gameover, win
	if (score >= bestScore) {
		bestScore = score;
		saveBestScore(bestScore);
	}
}

// 6. POMOcNE FUNKCIJE ZA BOJE I CRTANJE S "3D EFEKTOM"
function rgbString(rgb) {
	//pretvorba iz RGB polja u string
	return `rgb(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])})`;
}

function lighten(rgb, amount) {
	//svaku komponentu RGB-a pomaknemo prema bijeloj za zadani udio (ammount)
	return rgb.map((c) => c + (255 - c) * amount);
}

function darken(rgb, amount) {
	//svaku komponentu RGB-a pomaknemo prema crnoj za zadani udio (ammount)
	return rgb.map((c) => c * (1 - amount));
}

//nacrtamo i pofarbamo poligon
function fillPolygon(points, fillStyle) {
	//tocke poligona i boja ispune kao argumenti
	ctx.beginPath();
	ctx.moveTo(points[0][0], points[0][1]); //stavljanje olovke na prvu tocku, al ne crta
	for (let i = 1; i < points.length; i++)
		ctx.lineTo(points[i][0], points[i][1]);
	ctx.closePath();
	ctx.fillStyle = fillStyle; //postavi boju
	ctx.fill(); //pofarbaj
}
//crtanje rectenglea sa trapezima
function drawBeveledRect(x, y, w, h, rgb, bevel) {
	//bevel je debljina sjencanog ruba.
	ctx.save(); //spremljeno stanje konteksta kako sjena ne bi utjecala na ostala crtanja
	ctx.shadowColor = "rgba(150, 150, 150, 0.55)";
	ctx.shadowBlur = 6;
	ctx.shadowOffsetX = 3;
	ctx.shadowOffsetY = 3;
	const gradient = ctx.createLinearGradient(x, y, x, y + h); //gradijent od x1y1 do x2y2
	gradient.addColorStop(0, rgbString(lighten(rgb, 0.2))); //boja na pocetku i kraju
	gradient.addColorStop(1, rgbString(darken(rgb, 0.15)));
	ctx.fillStyle = gradient; //cime ce se pofarbat
	ctx.fillRect(x, y, w, h); //crtaj i farbaj pravokutnik
	ctx.restore(); //vracamo stanje konteksta (bez sjene)

	//crtanje trapeza unutar cigli za 3D efekt
	//sjencanje rubova: svjetlo dolazi s gornje lijeve strane
	const light = rgbString(lighten(rgb, 0.55));
	const dark = rgbString(darken(rgb, 0.45));
	// gornji rub (svijetli)
	fillPolygon(
		[
			[x, y],
			[x + w, y],
			[x + w - bevel, y + bevel],
			[x + bevel, y + bevel],
		],
		light,
	);
	// lijevi rub (svijetli)
	fillPolygon(
		[
			[x, y],
			[x + bevel, y + bevel],
			[x + bevel, y + h - bevel],
			[x, y + h],
		],
		light,
	);
	// donji rub (tamni)
	fillPolygon(
		[
			[x, y + h],
			[x + bevel, y + h - bevel],
			[x + w - bevel, y + h - bevel],
			[x + w, y + h],
		],
		dark,
	);
	// desni rub (tamni)
	fillPolygon(
		[
			[x + w, y],
			[x + w, y + h],
			[x + w - bevel, y + h - bevel],
			[x + w - bevel, y + bevel],
		],
		dark,
	);
}

// 7. ISCRTAVANJE
function clearCanvas() {
	ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT); //brise sve sa canvasa
	ctx.fillStyle = "#000000";
	ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT); //ispuni canvas crnom bojom
}

//crtanje svih cigli (koje su zive)
function drawBricks() {
	for (const brick of bricks) {
		if (brick.alive) {
			drawBeveledRect(
				brick.x,
				brick.y,
				brick.width,
				brick.height,
				brick.color,
				4,
			);
		}
	}
}

//crtanje palice
function drawPaddle() {
	drawBeveledRect(
		paddle.x,
		paddle.y,
		paddle.width,
		paddle.height,
		PADDLE_COLOR,
		3,
	);
}

//crtanje loptice
function drawBall() {
	drawBeveledRect(ball.x, ball.y, ball.size, ball.size, BALL_COLOR, 2);
}

//ispis tj. crtanje bodova
function drawScores() {
	ctx.font = SCORE_FONT;
	ctx.fillStyle = "#ffffff";
	ctx.textBaseline = "top"; //tekst ide ispod horizontalne linije argumenta

	ctx.textAlign = "left";
	ctx.fillText(`Score: ${score}`, SCORE_MARGIN_LEFT, SCORE_MARGIN_TOP);
	//u odnosu na SCORE_MARGIN_LEFT ide desno, tj lijevi dio teksta score se lijepi na score margin left

	ctx.textAlign = "right";
	ctx.fillText(
		`Best: ${bestScore}`,
		CANVAS_WIDTH - BEST_MARGIN_RIGHT, //slicno za bestScore, samo se desni dio bestScorea lijepi na CANVAS_WIDTH - BEST_MARGIN_RIGHT
		SCORE_MARGIN_TOP,
	);
}

//ispis pocetka igre, tj "lobby-a"
function drawStartScreen() {
	const centerX = CANVAS_WIDTH / 2;
	const centerY = CANVAS_HEIGHT / 2;

	ctx.fillStyle = "#ffffff";
	ctx.textAlign = "center";

	// "BREAKOUT": bijelo, bold, 36 px, srediste teksta u sredistu Canvasa
	ctx.font = TITLE_FONT;
	ctx.textBaseline = "middle";
	ctx.fillText("BREAKOUT", centerX, centerY);

	// "Press SPACE to begin": bijelo, bold + italic, 18 px, 10 px ispod donjeg ruba rijeci "BREAKOUT"
	ctx.font = SUBTITLE_FONT;
	ctx.textBaseline = "top";
	ctx.fillText(
		"Press SPACE to begin",
		centerX,
		centerY + TITLE_FONT_SIZE / 2 + TITLE_SUBTITLE_GAP,
	);
}

//ispis za kraj igre, ili game over ili win
function drawEndMessage(message) {
	ctx.font = END_MESSAGE_FONT;
	ctx.fillStyle = "#ffff00";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText(message, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
}

//glavna funkcija za crtanje, koristi sve prije da crta po canvasu ovisno o stanjum
//pozivat ce se svaki frame u loopu
function render() {
	clearCanvas(); //svaki frame s prvo cleara Canvas

	if (state === GameState.START) {
		//self explainatory
		drawScores();
		drawStartScreen();
		return;
	}

	// Tijekom igre i nakon njenog zavrsetka crta se scena; poruka se crta preko scene
	drawBricks();
	drawPaddle();
	drawBall();
	drawScores();

	if (state === GameState.GAME_OVER) drawEndMessage("GAME OVER");
	else if (state === GameState.WIN) drawEndMessage("YOU WIN!");
}

//8. DETEKCIJA KOLIZIJA
//preklapanje 2 pravokutnika, lakse je ici reverse razmisljanjem, kada se NE PREKLAPAJU?
function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
	return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
	//ne preklapaju se samo ako je jedan skroz lijevo, desno, iznad ili ispod drugoga
	//npr. ax < bx + bw, znaci pocinje li A prije nego B zavrsi na x koordinati
	//ax + aw > bx: A zavrsava nakon sto B pocne
	//svi su povezani AND operatorima jer ako samo jedan nije isitnit, znaci da se pravokunici dodiruju
}

//handleanje za koliziju sa canvasom
function handleWallCollisions() {
	if (ball.x <= 0) {
		// loptinac je na lijevom rubu
		ball.x = 0; //vratimo ju na rub
		ball.vx = Math.abs(ball.vx); //X komponenta brzine postaje pozitivna, ide u desno
	} else if (ball.x + ball.size >= CANVAS_WIDTH) {
		// desni rub
		ball.x = CANVAS_WIDTH - ball.size; //vrati ju na desni rub
		ball.vx = -Math.abs(ball.vx); //X komponenta brzine postaje negativna, ide u lijevo
	}
	if (ball.y <= 0) {
		// gornji rub
		ball.y = 0;
		ball.vy = Math.abs(ball.vy);
	}
}

//funkcija za provjeru jel loptica udarila paddle i ako je, odbije ju gore, a kut odbijanja ovisi o tome gdje je udarila paddle
function handlePaddleCollision() {
	if (ball.vy <= 0) return; // loptica se krece prema gore - ne moze udariti u palicu odozgo
	if (
		!rectsOverlap(
			ball.x,
			ball.y,
			ball.size,
			ball.size,
			paddle.x,
			paddle.y,
			paddle.width,
			paddle.height,
		)
	)
		return;

	//Ukupna brzina loptice: √(vx² + vy²) pamtimo je se mijenja smjer, a iznos mora ostati isti
	const speed = Math.hypot(ball.vx, ball.vy);

	// relativni polozaj udarca: -1 (lijevi rub palice) ... 0 (sredina) ... 1 (desni rub)
	const ballCenter = ball.x + ball.size / 2;
	const paddleCenter = paddle.x + paddle.width / 2;
	let hit = (ballCenter - paddleCenter) / (paddle.width / 2); //gdje je loptica udarila paddle, od -1.1 do 1.1

	hit = Math.max(-1, Math.min(1, hit)); //ogranicavanje hita jer moze loptica udarit u sam kut palice, pa joj je sredina van palice
	//-1: lijevi rub palice, 0: sredina, 1: desni rub

	const angle = hit * MAX_PADDLE_BOUNCE_ANGLE; //kut od okomice s obzirom na mjesto udarca
	ball.vx = speed * Math.sin(angle); //vodoravna komponenta brzine
	ball.vy = -speed * Math.cos(angle); //okomira komponenta brzine
	ball.y = paddle.y - ball.size; // izbacimo lopticu iznad palice
}

function handleBrickCollisions(prevX, prevY) {
	//polozaj loptice prije zadnjeg malog pomaka
	for (const brick of bricks) {
		if (!brick.alive) continue; //ako je cigla razbijena, preskoci
		if (
			!rectsOverlap(
				//ako cigla loptica ne dodirjue ciglu, isto preskoci
				ball.x,
				ball.y,
				ball.size,
				ball.size,
				brick.x,
				brick.y,
				brick.width,
				brick.height,
			)
		)
			continue;

		// Je li se loptica prije pomaka vodoravno, odnosno okomito, preklapala s ciglom, ako nije ni jedno, udarila je u kut
		const overlappedX =
			prevX < brick.x + brick.width && prevX + ball.size > brick.x; //udarila gore ili dolje ciglu
		const overlappedY =
			prevY < brick.y + brick.height && prevY + ball.size > brick.y; //udarila lijevu ili desnu starnu cigle

		if (overlappedX && !overlappedY) {
			ball.vy = -ball.vy; // gornja ili donja strana cigle
		} else if (overlappedY && !overlappedX) {
			ball.vx = -ball.vx; // lijeva ili desna strana cigle
		} else {
			// udarac u kut cigle: promjena oba smjera i povecanje brzine
			const speed = Math.hypot(ball.vx, ball.vy); //ukupna brzina
			const newSpeed = Math.min(speed * CORNER_SPEED_FACTOR, MAX_BALL_SPEED); //povecamo speed za 15% osim ako ne prekoraci max speed

			//povecanje komponenata brzina
			const factor = newSpeed / speed;
			ball.vx = -ball.vx * factor;
			ball.vy = -ball.vy * factor;
		}

		// vracamo lopticu na polozaj prije sudara kako ne bi "zapela" u cigli
		ball.x = prevX;
		ball.y = prevY;

		brick.alive = false; // cigla nestaje
		score += 1; // 1 unistena cigla = 1 bod

		// azuriramo najbolji rezultat cim ga igrac premasi (prikaz u gornjem desnom kutu)
		if (score > bestScore) {
			bestScore = score;
			saveBestScore(bestScore);
		}
		return; // u jednom pod-koraku obradujemo najvise jedan sudar s ciglom
	}
}

//9. AZURIRANJE STANJA IGRE (jedan korak animacije)
function updatePaddle(dt) {
	//dt je cca 1 frame na 60Hz
	let direction = 0; //svaki poziv krecemo od 0
	if (keys.left) {
		direction -= 1;
	}
	if (keys.right) {
		direction += 1;
	}
	paddle.x += direction * PADDLE_SPEED * dt;
	paddle.x = Math.max(0, Math.min(CANVAS_WIDTH - paddle.width, paddle.x));
	//X nije veci od 860 (desni rub canvasa, math min) ili manji od 0, tj lijevi rub canvasa (math max)
}

//funkcija za updateanje polozaja loptice, poziva se svaki frame i dijeli se na podkorake te gleda jel ima kakvih kolizija
//isto tako, gleda jel igra win ili lose
function updateBall(dt) {
	const stepDistance = Math.hypot(ball.vx, ball.vy) * dt; //koliko loptica prelazi pixela u jednom frameu (brzina puta vrijeme)
	const steps = Math.max(1, Math.ceil(stepDistance / MAX_SUBSTEP_DISTANCE)); //dijeljenje na podkorake da nijedan nije veci od 4px (kod nas 6/4=2)
	const stepDt = dt / steps; //vrijeme za 1 podkorak

	for (let i = 0; i < steps; i++) {
		//za svaki podkorak zapamtimo prevXY zbog onog vracanja da ne ostane u cigli
		const prevX = ball.x;
		const prevY = ball.y;
		ball.x += ball.vx * stepDt; //pomicemo lopticu
		ball.y += ball.vy * stepDt;

		handleWallCollisions();
		handlePaddleCollision();
		handleBrickCollisions(prevX, prevY);

		// sve cigle razbijene -> pobjeda
		if (score === BRICK_COUNT) {
			endGame(GameState.WIN);
			return;
		}
		// loptica je u potpunosti izasla kroz donji rub -> kraj igre
		if (ball.y > CANVAS_HEIGHT) {
			endGame(GameState.GAME_OVER);
			return;
		}
	}
}

//loop za igru
function gameLoop(timestamp) {
	if (lastFrameTime === null) {
		lastFrameTime = timestamp;
	}
	// dt ogranicavamo na 50 ms kako loptica ne bi "skocila" nakon povratka na karticu
	const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.05); //vrijeme proslo od proslog framea
	lastFrameTime = timestamp;

	if (state === GameState.PLAYING) {
		updatePaddle(dt);
		updateBall(dt);
	}
	render();

	requestAnimationFrame(gameLoop); // zakazujemo sljedeci korak animacije, ovdje je loop jer se rekurzivno poziva
	//kada sam alt+tab onda se ovo ne poziva tj pauzira se, zato se loptica zamrzne
}

// 10. UPRAVLJANJE TIPKOVNICOM
//pritisak tipki
document.addEventListener("keydown", (event) => {
	switch (event.code) {
		case "Space":
			event.preventDefault(); // sprjecava pomicanje stranice prema dolje spaceom
			if (state !== GameState.PLAYING) {
				startGame();
			}
			break;
		case "ArrowLeft":
		case "KeyA":
			event.preventDefault();
			keys.left = true;
			break;
		case "ArrowRight":
		case "KeyD":
			event.preventDefault();
			keys.right = true;
			break;
	}
});

//otpustanja tipki
document.addEventListener("keyup", (event) => {
	switch (event.code) {
		case "ArrowLeft":
		case "KeyA":
			keys.left = false;
			break;
		case "ArrowRight":
		case "KeyD":
			keys.right = false;
			break;
	}
});

//ako prozor izgubi fokus, otpustaju se sve tipke, da se palica ne nastavi micati
window.addEventListener("blur", () => {
	keys.left = false;
	keys.right = false;
});

//11. pokretanje
requestAnimationFrame(gameLoop);
