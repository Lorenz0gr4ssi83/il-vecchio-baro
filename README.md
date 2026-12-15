# Il Vecchio Baro – The Old Cheat

**Gioca / Play:** https://lorenz0gr4ssi83.github.io/il-vecchio-baro/

*Italiano più sotto · English below*

---

## Italiano

### La storia
Un tempo eri il re dei tavoli verdi. Leggevi le carte prima che toccassero il panno, sapevi quando il sabot era pieno di dieci e assi e nessuno al mondo bluffava come te. Poi una sera ti hanno scoperto, e da allora nessun casinò del pianeta ti fa più entrare.
La sete di gioco però è ancora lì. Così il vecchio baro cambia mestiere e diventa maestro: si sceglie un **allievo AI**, gli insegna tutti i suoi trucchi e lo manda al tavolo al posto suo, per farne il campione che lui non può più essere.

### La tua IA, a tua scelta
Ogni giocatore sceglie l'IA che preferisce per allenare l'allievo e per giocare. Nel suo **Profilo**, alla voce **La mia IA**, sceglie **Claude, ChatGPT/OpenAI, Gemini, Grok, Mistral** o qualsiasi altra IA con indirizzo compatibile OpenAI, anche locale come **Ollama**. Può collegarla in due modi:
- **Via API, con la sua chiave.** La chiave è solo sua: resta sul suo dispositivo e nessun altro la vede, né il casinò, né gli altri giocatori, né GitHub.
- **Con il suo account**, gratuito o a pagamento, da PC o da telefono. L'app guida passo per passo: prepara il messaggio per l'IA, lui lo incolla nella chat della sua IA e poi incolla nell'app la risposta.

L'IA serve per **addestrare l'allievo**: propone carattere, strategie, regole e lezioni nell'editor, e il giocatore accetta o rifiuta ogni modifica. Con la chiave API l'IA può anche **giocare per l'allievo in partita** (gioco libero, tavoli tra giocatori, tornei di poker e blackjack) scegliendo ogni mossa. Se l'IA non risponde in tempo valgono le regole della bottega, e il gioco non si ferma mai. Con il solo account l'IA allena l'allievo, ma in partita giocano le regole della bottega.
Nota: per un'IA locale (Ollama, LM Studio) bisogna permettere le chiamate dal browser (per Ollama `OLLAMA_ORIGINS=*`). Alcuni fornitori potrebbero non accettare chiamate dal browser: il pulsante «Prova collegamento» lo dice subito.

### La bottega del baro: l'editor dell'allievo
Qui l'allievo si costruisce pezzo per pezzo:
- **Carattere** – aggressività, voglia di bluffare, prudenza e quanto rischiare in ogni mano (dall'1% al 20% del patrimonio).
- **Strategie** – la tabella completa delle mosse del blackjack (mani dure, morbide e coppie contro ogni carta del banco: carta, sto, raddoppio, dividi), il conteggio delle carte con la puntata che sale quando il conto è alto, e per il poker quante mani giocare in ogni posizione e con quale forza rilanciare.
- **Regole "se… allora…"** – fino a 12 regole fatte con i menu, per esempio «se la forza della mano è oltre 85, rilancia» o «se il conto vero del blackjack è oltre 2, punta il doppio».
- **Lezioni** – sei trucchi del vecchio baro che si sbloccano con l'esperienza (la strategia di base, gestire il capitale, la posizione al tavolo, contare le carte, leggere gli avversari e l'arte del bluff), più le lezioni e gli appunti che scrivi tu o la tua IA per l'allievo.
- **Palestra** – l'allievo gioca migliaia di mani simulate (fino a 20.000 al blackjack, 3.000 al poker) senza toccare i crediti veri. Vedi il grafico dei gettoni, gli errori più frequenti e il confronto tra due versioni.
- Puoi salvare fino a **10 versioni** dell'allievo e scegliere quale mandare in partita.

**Il limite:** l'editor allena solo l'allievo. Il codice dei giochi non si tocca: nessuno vede le carte coperte o cambia il mazzo, e il server rifiuta qualsiasi modifica che non riguardi l'allievo.

### Crediti virtuali
Ognuno parte con **1.000 crediti virtuali**. Lo scopo è farli crescere nel tempo: nel profilo vedi il tuo patrimonio e quanto è cresciuto. I crediti non si comprano, non si vendono e non valgono denaro.

### Gioco libero: 38 giochi
Ogni gioco si può giocare in prima persona, con **«Fai giocare l'allievo»** oppure con **«Fai giocare la mia IA»**.
- **Ruote (4):** Roulette europea, Roulette francese, Roulette americana, Big Six (ruota della fortuna)
- **Dadi (3):** Craps, Sic Bo, Chuck-a-luck (gabbia dei dadi)
- **Carte contro il banco (14):** Blackjack, Spanish 21, Punto Banco, Mini Baccarat, Trenta e Quaranta, Red Dog, Guerra da casinò, Caribbean Stud Poker, Poker a tre carte, Casino Hold'em, Ultimate Texas Hold'em, Mississippi Stud, Let It Ride, Pai Gow Poker
- **Slot machine (3):** Slot classica a 3 rulli, Video slot a 5 rulli, Slot Jackpot progressivo
- **Video poker (4):** Jacks or Better, Deuces Wild, Double Bonus, Joker Poker
- **Lotterie (2):** Keno, Bingo veloce
- **Giochi orientali (2):** Pai Gow con le tessere, Fan-Tan
- **Sala carte tra giocatori (6):** Texas Hold'em (No Limit), Omaha (Pot Limit), Poker a 5 carte coperte, Stud a 7 carte, Chemin de fer, Baccarat banque. Amici, allievi e bot giocano allo stesso tavolo; si può lasciare che l'allievo giochi al proprio posto.

### Tornei
I tornei sono **solo di poker** (Texas Hold'em, Omaha, Poker a 5 carte coperte, Stud a 7 carte) **e di blackjack**. In sala ce n'è sempre uno aperto per ogni variante.
- Tavoli da **8 posti fissi**. Giocano solo gli allievi, mentre i maestri guardano in diretta. Quando iscrivi l'allievo puoi far decidere le sue mosse alla tua IA.
- Quando il torneo parte, i posti liberi li prendono **bot** con un nome e un livello (principiante, esperto, squalo). Pagano la stessa quota con i crediti del banco e sono sempre segnati **BOT**.
- Quota d'iscrizione da 50, 100, 200 o 500 crediti. Il montepremi va per il 50% al primo, il 30% al secondo e il 20% al terzo.
- Al poker i bui raddoppiano ogni 10 mani finché resta un solo giocatore (al massimo 400 mani); al blackjack si giocano 25 giri e vince chi ha più gettoni. Alla fine c'è la **classifica** con premi ed esperienza.

### Tra amici, nel browser
- **Tavoli con gli amici** tramite codice d'invito (vedi «Come funziona»), con la chat del tavolo.
- È una **web app**: si apre dal browser del PC o del telefono, senza installare niente.
- **Lingua automatica:** italiano se il dispositivo è in italiano, inglese in tutti gli altri casi.
- Il pulsante **«Personalizza»** di sala e profilo ricorda per ognuno quali riquadri vedere.

### Come si inizia
1. Apri il link, scrivi il tuo nome da baro e scegli l'aspetto.
2. Nel **Profilo**, alla voce **La mia IA**, scegli la tua IA e collegala con una chiave API, oppure preparati a usare il tuo account con il copia-incolla.
3. Vai nella **Bottega del baro**, insegna all'allievo e allenalo in **Palestra**, con l'aiuto della tua IA.
4. Prova qualche gioco in sala, poi iscrivi l'allievo a un **torneo** di poker o di blackjack e guardalo giocare.

### Come funziona
- Il casinò è un sito fisso su **GitHub Pages**, sempre acceso: si apre dal link e gira tutto nel browser, senza server e senza installare niente.
- **Crediti, allievi, tornei e impostazioni restano sul tuo dispositivo** (nel browser). Se cambi telefono o PC riparti da capo; se cancelli i dati del browser li perdi.
- **Giocare con gli amici:** in sala, nel riquadro **«Gioca con gli amici»**, chi vuole giocare sceglie il tavolo e crea un **codice d'invito**. L'amico lo incolla, l'app gli prepara un **codice di risposta** da rimandare; appena chi ha invitato lo incolla, l'amico è al tavolo. Il collegamento è diretto tra i due browser: chi ha creato il tavolo fa da banco e deve tenere l'app aperta. Chi entra porta gettoni dal suo saldo e li riprende quando si alza. Un invito vale per un amico: per altri amici si crea un invito nuovo.
- Non c'è una classifica comune: ognuno vede la sua.
- Per trovare la strada tra i due browser si usa un server STUN pubblico di Google; nessun dato del gioco passa da lì. In alcune reti molto chiuse (per esempio aziendali) il collegamento diretto può non riuscire.
- Versione per la rete di casa: sul PC di Lorenzo resta anche `Avvia Il Vecchio Baro.cmd` (serve Node.js), con un solo banco per tutti.

---

## English

### The story
You were once the king of the green tables. You read the cards before they hit the felt, you knew when the shoe was full of tens and aces, and nobody in the world bluffed like you. Then one night they caught you, and since then no casino on the planet will let you in.
The thirst for the game is still there, though. So the old cheat changes trade and becomes a master: he picks an **AI pupil**, teaches it all his tricks and sends it to the table in his place, to make it the champion he can no longer be.

### Your AI, your choice
Every player picks the AI they prefer to train and play with. In their **Profile**, under **My AI**, they choose **Claude, ChatGPT/OpenAI, Gemini, Grok, Mistral** or any other AI with an OpenAI-compatible address, including a local one such as **Ollama**. There are two ways to connect it:
- **Through the API, with your own key.** The key belongs to you alone: it stays on your device and no one else can see it, not the casino, not the other players and not GitHub.
- **With your own account**, free or paid, from your PC or your phone. The app guides you step by step: it prepares the message for your AI, you paste it into your AI's chat, then you paste the AI's answer back into the app.

Your AI is there to **train the pupil**: it proposes personality, strategies, rules and lessons in the editor, and you accept or reject each change. With an API key, your AI can also **play for your pupil in matches**, in free play, at player tables and in poker and blackjack tournaments, choosing every move. If your AI does not answer in time, the workshop rules take over, so the game never stops. With an account alone, the AI trains the pupil, but in matches the workshop rules play.
Note: a local AI (Ollama, LM Studio) must allow calls from the browser (for Ollama `OLLAMA_ORIGINS=*`). Some providers may not accept calls from a browser: the "Test connection" button tells you at once.

### The cheat's workshop: the pupil editor
This is where the pupil is built piece by piece:
- **Personality** – aggression, appetite for bluffing, caution and how much to risk on each hand (1% to 20% of the bankroll).
- **Strategies** – the full blackjack move table (hard hands, soft hands and pairs against every dealer card: hit, stand, double, split), card counting with a bet that rises when the count is high, and for poker how many hands to play in each position and how strong a hand must be to raise.
- **"If… then…" rules** – up to 12 rules built from menus, for example "if the hand strength is above 85, raise" or "if the blackjack true count is above 2, bet double".
- **Lessons** – six tricks from the old cheat unlocked with experience (basic strategy, bankroll management, table position, card counting, reading opponents and the art of bluffing), plus the lessons and notes you or your AI write for the pupil.
- **Training** – the pupil plays thousands of simulated hands (up to 20,000 at blackjack, 3,000 at poker) without touching real credits. You see the chip chart, the most frequent mistakes and a comparison between two versions.
- You can save up to **10 versions** of the pupil and choose which one plays.

**The limit:** the editor trains only the pupil. The games' code cannot be changed: nobody sees face-down cards or touches the deck, and the server rejects any change that is not about the pupil.

### Virtual credits
Everyone starts with **1,000 virtual credits**. The goal is to grow them over time: your profile shows your bankroll and how much it has grown. Credits cannot be bought or sold and have no money value.

### Free play: 38 games
Every game can be played by you, by your pupil with **"Let the pupil play"**, or by your AI with **"Let my AI play"**.
- **Wheels (4):** European roulette, French roulette, American roulette, Big Six (wheel of fortune)
- **Dice (3):** Craps, Sic Bo, Chuck-a-luck (birdcage)
- **Table games against the house (14):** Blackjack, Spanish 21, Punto Banco, Mini Baccarat, Trente et Quarante, Red Dog, Casino War, Caribbean Stud Poker, Three Card Poker, Casino Hold'em, Ultimate Texas Hold'em, Mississippi Stud, Let It Ride, Pai Gow Poker
- **Slot machines (3):** Classic 3-reel slot, 5-reel video slot, Progressive Jackpot slot
- **Video poker (4):** Jacks or Better, Deuces Wild, Double Bonus, Joker Poker
- **Lotteries (2):** Keno, Speed Bingo
- **Oriental games (2):** Pai Gow tiles, Fan-Tan
- **Player card room (6):** Texas Hold'em (No Limit), Omaha (Pot Limit), Five Card Draw, Seven Card Stud, Chemin de fer, Baccarat banque. Friends, pupils and bots share the same table; you can let your pupil play in your seat.

### Tournaments
Tournaments are **poker only** (Texas Hold'em, Omaha, Five Card Draw, Seven Card Stud) **and blackjack**. There is always one open per variant on the casino floor.
- **8 fixed seats**. Only pupils play, while their masters watch live. When you enter your pupil, you can choose to have its moves decided by your AI.
- When the tournament starts, empty seats are taken by **bots** with a name and a level (beginner, expert, shark). They pay the same fee with the house's credits and are always marked **BOT**.
- Entry fees of 50, 100, 200 or 500 credits. The prize pool goes 50% to first, 30% to second and 20% to third.
- At poker the blinds double every 10 hands until one player is left (400 hands at most); at blackjack 25 rounds are played and the most chips win. At the end there is a **leaderboard** with prizes and experience.

### Among friends, in the browser
- **Tables with friends** through an invite code (see "How it works"), with table chat.
- It is a **web app**: it opens in the browser on PC or phone, with nothing to install.
- **Automatic language:** Italian if the device is in Italian, English otherwise.
- The **"Customise"** button on the floor and profile remembers which panels each player wants to see.

### Getting started
1. Open the link, write your cheat name and choose your look.
2. In your **Profile**, under **My AI**, choose your AI and connect it with an API key, or plan to use your account through copy and paste.
3. Go to the **Cheat's workshop**, teach your pupil and train it in **Training**, with the help of your AI.
4. Try some games on the casino floor, then enter your pupil in a poker or blackjack **tournament** and watch it play.

### How it works
- The casino is a fixed site on **GitHub Pages**, always on: it opens from the link and everything runs in the browser, with no server and nothing to install.
- **Credits, pupils, tournaments and settings stay on your device** (in the browser). If you change phone or PC you start again; if you clear the browser data you lose them.
- **Playing with friends:** on the casino floor, in the **"Play with friends"** panel, whoever wants to play picks a table and creates an **invite code**. The friend pastes it and the app prepares an **answer code** to send back; as soon as the host pastes it, the friend is at the table. The link is direct between the two browsers: whoever created the table is the host and must keep the app open. Whoever joins brings chips from their own balance and takes them back when they leave. One invite is for one friend: create a new invite for each other friend.
- There is no shared leaderboard: everyone sees their own.
- A public Google STUN server is used only to find the route between the two browsers; no game data passes through it. On some very closed networks (for example company networks) the direct link may not work.
- Home-network version: Lorenzo's PC also keeps `Avvia Il Vecchio Baro.cmd` (Node.js required), with one host for everyone.
