/* Rebuilders: Port Aster - hot-seat browser prototype (UI). Rules live in engine.js, data in cards.js. */
(function () {
'use strict';
var E = window.RebuildersEngine, C = window.REBUILDERS_CARDS;
var qs = new URLSearchParams(location.search);
var PUBLIC = !!window.REBUILDERS_PUBLIC;   // set by build-public.py: the published copy has the testing aids switched off
if (PUBLIC) { ['autoplay', 'script', 'clickbot', 'selfcheck', 'gentle', 'preset', 'modal'].forEach(function (k) { qs.delete(k); }); }
var PAGE_ERRORS = window.__errs || [];
if (!E || !C) {
  document.body.innerHTML = '<p style="padding:24px;font-family:sans-serif">engine.js / cards.js did not load.</p>';
  return;
}
var W = E.useCards(C), SYS = E.SYS, RES = E.RES;
var DM = W.dmeta, ROLE = W.role, PROJ = W.project, CR = W.crisis, ECHO = W.echo, DIL = W.dilemma;

// ============================================================== i18n  (card texts stay English; chrome and rules summaries are bilingual)
var P = {
  'app.title': ['Rebuilders: Port Aster', 'Rebuilders: Port Aster'],
  'app.sub': ['Scenario 1: The First Winter. Cooperative, hot-seat, one screen.', 'Сценарій 1: «Перша зима». Кооперативна гра за одним екраном.'],
  'footer': ['Prototype — no final art. Rules v0.2.', 'Прототип — без фінальної графіки. Правила v0.2.'],
  'footer.public': ['Rebuilders: Port Aster © 2026 Oleksandr Kiian. Free to play for personal, non-commercial use. All rights reserved. Prototype — no final art, rules v0.2.', 'Rebuilders: Port Aster © 2026 Олександр Кіян. Грати можна безкоштовно для особистого некомерційного використання. Усі права захищено. Прототип — без фінальної графіки, правила v0.2.'],
  'footer.feedback': ['Played a game? Press “Save protocol (JSON)” and send the file to {c}. It helps us balance the game.', 'Зіграли партію? Натисніть «Зберегти протокол (JSON)» і надішліть файл на {c}. Це допоможе збалансувати гру.'],
  'btn.howto': ['How to play', 'Як грати'], 'btn.save': ['Save protocol (JSON)', 'Зберегти протокол (JSON)'],
  'btn.copyseed': ['Copy seed', 'Копіювати seed'], 'btn.copylink': ['Copy link', 'Копіювати посилання'],
  'btn.new': ['New game', 'Нова гра'], 'btn.undo': ['Undo', 'Скасувати'], 'btn.restart': ['Restart turn', 'Хід спочатку'],
  'btn.close': ['Close', 'Закрити'], 'btn.cancel': ['Cancel', 'Скасувати'], 'btn.ok': ['Confirm', 'Підтвердити'],
  'btn.next': ['Next', 'Далі'], 'btn.again': ['Play again', 'Зіграти ще'], 'btn.setup': ['Back to setup', 'До налаштувань'],
  'btn.resolve': ['Resolve', 'Виконати'], 'btn.endturn': ['End turn', 'Завершити хід'], 'btn.night': ['Resolve the Night', 'Провести Ніч'],
  'btn.invest': ['Invest', 'Внесок'], 'btn.choose': ['Choose', 'Обрати'], 'btn.reopen': ['Show the Dilemma', 'Показати Дилему'],
  'setup.players': ['Players', 'Гравців'], 'setup.solo': ['1 player = 2 heroes', '1 гравець = 2 герої'],
  'setup.heroes': ['Heroes', 'Герої'], 'setup.default': ['Default team', 'Типова команда'], 'setup.random': ['Random', 'Випадково'],
  'setup.seed': ['Seed (optional)', 'Seed (необов’язково)'], 'setup.seedph': ['empty = random', 'порожньо = випадковий'],
  'setup.start': ['Start the game', 'Почати гру'], 'setup.selected': ['Selected {n} of {m}', 'Обрано {n} з {m}'],
  'setup.lang': ['Language', 'Мова'], 'setup.actions': ['{n} actions per hero', '{n} дій на героя'],
  'setup.extra': ['+2 Crises per week in weeks 4–8', '+2 Кризи за тиждень у тижнях 4–8'],
  'ph.dilemma': ['Dilemma', 'Дилема'], 'ph.crises': ['Crises', 'Кризи'], 'ph.actions': ['Actions', 'Дії'], 'ph.night': ['Night', 'Ніч'], 'ph.over': ['Game over', 'Кінець гри'],
  'week': ['Week {w} of {n}', 'Тиждень {w} з {n}'], 'hdr.chair': ['Chair', 'Голова'],
  'city': ['City', 'Місто'], 'hope': ['Hope', 'Надія'], 'exodus': ['Exodus', 'Виїзди'], 'weeks': ['Weeks (Crises per week)', 'Тижні (Кризи за тиждень)'],
  'capacities': ['Capacity of systems', 'Потужність систем'], 'projects': ['Projects', 'Проєкти'], 'heroes': ['Heroes', 'Герої'], 'log': ['Event log', 'Журнал подій'],
  'win.goal': ['Win after week {n}: Hope ≥ {h}, Exodus < {x}, {s}+ systems at 3.', 'Перемога після тижня {n}: Надія ≥ {h}, Виїздів < {x}, {s}+ систем на 3.'],
  'win.now': ['Systems at 3+: {a} (need {b})', 'Систем на 3+: {a} (потрібно {b})'],
  'tile.ruins': ['RUINS', 'РУЇНИ'], 'tile.gathered': ['gathered', 'зібрано'], 'tile.pop': ['Population {p} of {p0}', 'Населення {p} з {p0}'],
  'tile.need': ['Need {n} of {c}', 'Потреб {n} з {c}'], 'tile.crowded': ['Crowded (3+ Need): Gather gives only 1 resource; Night costs Hope.', 'Переповнено (3+ Потреби): Збір дає лише 1 ресурс; уночі мінус Надія.'],
  'tile.full': ['FULL: the next Need here is a breaking point.', 'ПОВНО: наступна Потреба тут це точка зламу.'],
  'tile.immune': ['{s} Need is never placed here.', '{s} Потреби тут не з’являються.'],
  'tile.exo': ['{n} Exodus token(s) came from here', '{n} жетон(и) Виїзду з цього району'],
  'hero.at': ['at', 'у'], 'hero.resolve': ['Resolve', 'Рішучість'], 'hero.actions': ['Actions', 'Дії'], 'hero.turn': ['Turn', 'Хід'],
  'hero.burn.now': ['Burned out: {n} fewer actions this week', 'Вигорання: цього тижня на {n} дії менше'],
  'hero.burn.next': ['Burnout next week (Resolve 0)', 'Наступного тижня вигорання (Рішучість 0)'],
  'hero.power': ['Power', 'Сила'], 'hero.burden': ['Burden', 'Тягар'],
  'act.move': ['Move', 'Рух'], 'act.move.free': ['Move (free)', 'Рух (безкоштовно)'], 'act.gather': ['Gather', 'Збір'], 'act.relieve': ['Relieve', 'Допомога'],
  'act.qf': ['Quick Fix', 'Швидка латка'], 'act.share': ['Share', 'Обмін'], 'act.rally': ['Rally', 'Збори'], 'act.broadcast': ['Broadcast', 'Ефір'],
  'hint.move': ['Click a highlighted district to move there. Click Move again to cancel.', 'Натисніть підсвічений район, щоб піти туди. Ще раз «Рух» — скасувати.'],
  'hint.noactions': ['No actions left. End the turn.', 'Дій не лишилось. Завершіть хід.'],
  'hint.dilemma': ['The week begins with a Dilemma. Choose A or B.', 'Тиждень починається з Дилеми. Оберіть A або B.'],
  'hint.invest': ['Invest with the buttons on the Project cards.', 'Внесок — кнопками на картках Проєктів.'],
  'why.noactions': ['No actions left', 'Дій не лишилось'], 'why.ruins': ['Ruins: nothing to gather', 'Руїни: збирати нічого'],
  'why.gathered': ['Already gathered here this week', 'Тут уже збирали цього тижня'], 'why.noneed': ['No Need here', 'Тут немає Потреб'],
  'why.nores': ['Needs at least 1 resource', 'Потрібен хоча б 1 ресурс'], 'why.nomove': ['Nowhere to go', 'Йти нікуди'],
  'why.share': ['No hero to share with (same district required)', 'Немає з ким обмінятись (потрібен той самий район)'],
  'why.rally': ['Once per week, costs 2 Funds, Hope below the maximum', 'Раз на тиждень, 2 Кошти, Надія нижче максимуму'],
  'why.bcast': ['Sol only, once per week, Hope below the maximum', 'Лише Сол, раз на тиждень, Надія нижче максимуму'],
  'why.invest.project': ['not open', 'не відкрито'],
  'crisis.title': ['Crisis {i} of {n}', 'Криза {i} з {n}'], 'crisis.echo': ['Echo', 'Відлуння'], 'crisis.thr': ['Threshold {t}', 'Поріг {t}'],
  'crisis.cap': ['{s} capacity {c}', 'Потужність {s}: {c}'], 'crisis.mitigated': ['Capacity ≥ threshold: only the first district gets Need.', 'Потужність ≥ порогу: Потреби лише в перший район.'],
  'crisis.below': ['Capacity below threshold: Need in ALL listed districts, then the extra effect.', 'Потужність нижче порогу: Потреби в УСІ райони зі списку, потім додатковий ефект.'],
  'crisis.first': ['always', 'завжди'], 'crisis.onlybelow': ['only if below', 'лише нижче порогу'], 'crisis.extra': ['Below threshold', 'Нижче порогу'],
  'crisis.ilse': ['Use Ilse’s Load Balancing (+1 Energy capacity, once per week)', 'Застосувати «Балансування навантаження» Ілзе (+1 до Енергії, раз на тиждень)'],
  'crisis.echo.rule': ['Echo: 2 {s} Need in the district with the most {s} Need (tie: higher population, then your choice) and 1 in the most populated neighbouring district. Ruins and protected districts do not count.',
                       'Відлуння: 2 Потреби {s} у район, де їх найбільше (рівність: більше населення, далі ваш вибір) і 1 у найбільш населений сусідній район. Руїни й захищені райони не рахуються.'],
  'crisis.tie.d': ['Tie: choose the district for the 2 Need', 'Рівність: оберіть район для 2 Потреб'], 'crisis.tie.n': ['Tie: choose the neighbouring district for 1 Need', 'Рівність: оберіть сусідній район для 1 Потреби'],
  'crisis.reveal': ['Reveal the next card', 'Відкрити наступну карту'],
  'dil.title': ['The News', 'Новини'], 'dil.choose': ['Choose A or B', 'Оберіть A або B'], 'dil.optA': ['Option A', 'Варіант A'], 'dil.optB': ['Option B', 'Варіант B'],
  'dil.tie': ['Tie in discussion: the Chair decides.', 'Рівні голоси: вирішує Голова ради.'],
  'dil.noeffect': ['No effect', 'Без наслідків'],
  'dil.chair': ['Chair of the council: {h}', 'Голова ради: {h}'],
  'alloc.gain': ['Split the gained resources between the heroes', 'Розподіліть здобуті ресурси між героями'],
  'alloc.pay': ['Choose who pays', 'Оберіть, хто платить'], 'alloc.need': ['{r}: {a} of {n} assigned', '{r}: розподілено {a} з {n}'],
  'rm.title': ['Remove {n} {s} Need anywhere', 'Приберіть {n} Потреб(и) {s} будь-де'], 'rm.sel': ['Selected {a} of {n}', 'Обрано {a} з {n}'],
  'rel.title': ['Relieve in {d}', 'Допомога в районі {d}'],
  'rel.help.own': ['Remove up to 2 {s} Need, OR 1 Need of any colour.', 'Приберіть до 2 Потреб {s} АБО 1 Потребу будь-якого кольору.'],
  'rel.help.sur': ['Triage: up to 2 Health Need AND 1 Need of another colour.', 'Тріаж: до 2 Потреб Здоров’я І 1 Потребу іншого кольору.'],
  'rel.help.any': ['Remove 1 Need of any colour.', 'Приберіть 1 Потребу будь-якого кольору.'],
  'rel.help.bonus': ['The Clinics here add 1 extra Need of any colour.', 'Клініки тут додають ще 1 Потребу будь-якого кольору.'],
  'rel.invalid': ['That is more than this hero may remove.', 'Це більше, ніж може прибрати цей герой.'],
  'qf.title': ['Quick Fix: {s} in {d}', 'Швидка латка: {s} у районі {d}'],
  'qf.body': ['Pay 1 resource and remove ALL {s} Need here ({n}). Then 1 {s} Echo is shuffled into the Crisis deck: the problem comes back stronger.',
              'Заплатіть 1 ресурс і приберіть УСІ Потреби {s} тут ({n}). Потім 1 Відлуння {s} замішується в колоду Криз: проблема повернеться сильнішою.'],
  'qf.noecho': ['No {s} Echo is left, so Hope −1 instead.', 'Відлунь {s} не лишилось, тому Надія −1.'],
  'qf.pay': ['Pay with', 'Платити'],
  'inv.title': ['Invest in {p}', 'Внесок у «{p}»'], 'inv.rem': ['Still needed', 'Ще потрібно'], 'inv.have': ['hero holds', 'у героя'],
  'inv.arc': ['Noor’s Materials count double in Housing projects (never above what is left).', 'Матеріали Нур у Проєкті Житла рахуються подвійно (не більше залишку).'],
  'inv.prereq': ['Needs {s} capacity {n}', 'Потрібна Потужність {s} ≥ {n}'],
  'inv.progress': ['Progress', 'Прогрес'], 'inv.nothing': ['Choose at least one resource', 'Оберіть хоча б один ресурс'],
  'share.title': ['Share resources', 'Обмін ресурсами'], 'share.to': ['Give to', 'Віддати'], 'share.free': ['Share costs no action (Cargo Bikes).', 'Обмін без дії (Вантажні велосипеди).'],
  'share.anywhere': ['Kenji’s Routes: share with a hero in any district.', 'Маршрути Кендзі: обмін з героєм у будь-якому районі.'],
  'gather.title': ['Gather in {d}', 'Збір у районі {d}'], 'gather.pick': ['Crowded district: take 1 tile resource', 'Переповнений район: візьміть 1 ресурс плитки'],
  'gather.extra': ['Energy 3 bonus: +1 resource of your choice', 'Бонус Енергії 3: +1 ресурс на вибір'],
  'night.title': ['Night', 'Ніч'], 'night.report': ['Night report — week {w}', 'Звіт про Ніч — тиждень {w}'],
  'night.steps': ['1. Crowded districts (3+ Need) cost Hope.  2. 7+ Need on the board: Hope −1.  3. Building effects.  4. Heroes in districts with 2+ Need and burdens: Resolve.  5. Capacity-3 bonuses.  6. The Chair passes on; next week.',
                  '1. Переповнені райони (3+ Потреби) коштують Надії.  2. 7+ Потреб на полі: Надія −1.  3. Ефекти будівель.  4. Герої в районах з 2+ Потребами і тягарі: Рішучість.  5. Бонуси Потужності 3.  6. Голова ради передає жетон; новий тиждень.'],
  'night.rad': ['Sol cancels the first Hope loss of the Night', 'Сол скасовує першу втрату Надії вночі'],
  'night.income': ['Night income: who receives it?', 'Нічний дохід: хто отримує?'], 'night.nothing': ['A quiet night.', 'Тиха ніч.'],
  'night.next': ['Next week', 'Наступний тиждень'], 'night.final': ['See the result', 'Побачити результат'],
  'end.win': ['The city holds', 'Місто вистояло'], 'end.lose': ['The city is lost', 'Місто втрачено'],
  'end.cause.hope': ['Hope fell to 0.', 'Надія впала до 0.'], 'end.cause.exodus': ['Too many people left (6 Exodus tokens).', 'Занадто багато людей поїхало (6 жетонів Виїзду).'],
  'end.cause.systems': ['The winter ended, but the win conditions were not met.', 'Зима скінчилась, але умов перемоги не виконано.'],
  'end.need.hope': ['Hope ended at {h} (needs {m}).', 'Надія наприкінці: {h} (потрібно {m}).'], 'end.need.sys': ['Only {a} system(s) reached capacity 3 (needs {b}).', 'Лише {a} систем(и) досягли Потужності 3 (потрібно {b}).'],
  'end.stars': ['Stars', 'Зірки'], 'end.star1': ['Victory', 'Перемога'], 'end.star2': ['Four systems at capacity 3+', 'Чотири системи з Потужністю 3+'], 'end.star3': ['No Echo left in the Crisis deck', 'У колоді Криз не лишилось Відлунь'],
  'end.chronicle': ['Chronicle of the city', 'Хроніка міста'], 'end.buildings': ['Buildings', 'Будівлі'], 'end.ruins': ['Ruins', 'Руїни'],
  'end.debt': ['Echoes left in the deck (debt of the city)', 'Відлуння, що лишились у колоді (борг міста)'], 'end.dilemmas': ['Dilemma choices', 'Рішення Дилем'],
  'end.none': ['none', 'немає'], 'end.final': ['Final state', 'Підсумок'], 'end.time': ['Duration {m} min', 'Тривалість {m} хв'],
  'end.protocol': ['Save protocol (JSON)', 'Зберегти протокол (JSON)'],
  'toast.copied': ['Copied', 'Скопійовано'], 'toast.saved': ['Protocol saved', 'Протокол збережено'], 'toast.error': ['Not possible: {m}', 'Неможливо: {m}'],
  'confirm.new': ['Abandon this game and go back to setup?', 'Залишити цю гру й повернутись до налаштувань?'],
  'howto.title': ['How to play (one screen)', 'Як грати (на одному екрані)'],
  'howto.1': ['Goal: survive 8 weeks. After week 8 you win with Hope ≥ 2, fewer than 6 Exodus tokens and at least two systems at capacity 3. More stars: four systems at 3, and no Echo left in the Crisis deck.',
              'Мета: пережити 8 тижнів. Після 8-го тижня ви перемагаєте, якщо Надія ≥ 2, Виїздів менше 6 і щонайменше дві системи мають Потужність 3. Більше зірок: чотири системи на 3 і жодного Відлуння в колоді Криз.'],
  'howto.2': ['Each week: Dilemma (choose A/B) → Crises (cards resolve one by one) → Actions (each hero in turn) → Night.',
              'Кожен тиждень: Дилема (A/B) → Кризи (карти по одній) → Дії (кожен герой по черзі) → Ніч.'],
  'howto.3': ['A district holds at most 4 Need. A 5th is a breaking point: Exodus token, population −1, Hope −1. At population 0 the district becomes Ruins.',
              'Район вміщує не більше 4 Потреб. П’ята це точка зламу: жетон Виїзду, населення −1, Надія −1. При населенні 0 район стає Руїнами.'],
  'howto.4': ['A Crisis with capacity ≥ its threshold only hits the first district. Below the threshold it hits all listed districts and adds its extra effect.',
              'Криза з Потужністю ≥ порогу б’є лише перший район. Нижче порогу — усі райони зі списку плюс додатковий ефект.'],
  'howto.5': ['Actions: Move; Gather (once per district per week; 3+ Need there = only 1 resource); Relieve (remove Need); Quick Fix (pay 1, clear a colour, but an Echo returns it stronger); Invest in Projects (they raise capacity for good); Share; Rally (2 Funds: Hope +1, once a week); your hero power.',
              'Дії: Рух; Збір (раз на район за тиждень; 3+ Потреби = лише 1 ресурс); Допомога (прибрати Потребу); Швидка латка (1 ресурс, прибрати колір, але Відлуння поверне біду сильнішою); Внесок у Проєкти (назавжди піднімають Потужність); Обмін; Збори (2 Кошти: Надія +1, раз на тиждень); сила героя.'],
  'howto.6': ['Night: each district with 3+ Need − 1 Hope; 7+ Need on the whole board − 1 Hope; building effects; a hero standing in a district with 2+ Need loses 1 Resolve; capacity-3 bonuses. Resolve 0 means −2 actions next week.',
              'Ніч: кожен район із 3+ Потребами − 1 Надії; 7+ Потреб на полі − 1 Надії; ефекти будівель; герой у районі з 2+ Потребами втрачає 1 Рішучості; бонуси Потужності 3. Рішучість 0 = −2 дії наступного тижня.'],
  'howto.7': ['Hot-seat: everyone sits at one screen and decides together; the Chair breaks ties. Undo lasts for the current hero’s turn. Hover any underlined term for its meaning.',
              'За одним екраном: усі разом обговорюють і вирішують; за рівності вирішує Голова ради. «Скасувати» діє в межах ходу поточного героя. Наведіть курсор на підкреслений термін, щоб побачити пояснення.'],
  'hp.pop': ['people', 'люди']
};
var GLOSS = {
  need: ['Need: a token of trouble in a district, coloured by system. A district holds 4.', 'Потреба: жетон біди в районі, колір = система. Район вміщує 4.'],
  hope: ['Hope (0–10): the city’s morale. At 0 you lose.', 'Надія (0–10): дух міста. На 0 гра програна.'],
  exodus: ['Exodus: people leaving. 6 tokens = defeat.', 'Виїзд: люди їдуть. 6 жетонів = поразка.'],
  capacity: ['Capacity (0–5): how well a system resists Crises. At 3 it gives a bonus.', 'Потужність (0–5): наскільки система витримує Кризи. На 3 дає бонус.'],
  resolve: ['Resolve (0–5): at 0 the hero burns out: 2 fewer actions next week.', 'Рішучість (0–5): на 0 герой вигоряє: наступного тижня на 2 дії менше.'],
  echo: ['Echo: a returning problem shuffled into the Crisis deck by a Quick Fix. Each one left in the deck is city debt.', 'Відлуння: проблема, що повертається; замішується в колоду Криз після Швидкої латки. Кожне Відлуння, що лишилось у колоді, це борг міста.'],
  breaking: ['Breaking point: a 5th Need in a district. Exodus token, population −1, Hope −1.', 'Точка зламу: 5-та Потреба в районі. Виїзд, населення −1, Надія −1.'],
  ruins: ['Ruins: population 0. Need is removed and never placed again; nothing to gather. Walking through and building a Project there is allowed.', 'Руїни: населення 0. Потреби прибрано й більше не кладуть; збирати нічого. Ходити й добудовувати Проєкт можна.'],
  chair: ['Chair of the council: opens the turn order and breaks ties. Passes left each Night.', 'Голова ради: починає хід і вирішує рівність голосів. Щоночі передає жетон.'],
  bonus3: ['Capacity 3 bonus', 'Бонус Потужності 3'],
  M: ['Materials', 'Матеріали'], L: ['Labor', 'Праця'], F: ['Funds', 'Кошти'],
  gathered: ['This district has already been gathered this week.', 'Цей район уже збирали цього тижня.'],
  quickfix: ['Quick Fix: removes ALL Need of one colour here for 1 resource, but shuffles an Echo into the Crisis deck.', 'Швидка латка: прибирає УСІ Потреби одного кольору тут за 1 ресурс, але замішує Відлуння в колоду Криз.'],
  prereq: ['Prerequisite: this capacity must be reached before anyone may Invest.', 'Передумова: цю Потужність треба мати, поки не можна робити Внесок.'],
  burden: ['Burden: a hero loses 1 Resolve at Night if 5+ Need of their colour are on the board (Sol: Hope ≤ 3).', 'Тягар: герой втрачає 1 Рішучості вночі, якщо на полі 5+ Потреб його кольору (Сол: Надія ≤ 3).']
};
var BONUS3 = {
  ENE: ['Every Gather gives +1 resource of your choice.', 'Кожен Збір дає +1 ресурс на вибір.'],
  HEA: ['The first breaking point each week takes no population.', 'Перша точка зламу кожного тижня не забирає населення.'],
  HOU: ['At Night Hope falls only for districts with 4 Need.', 'Уночі Надія падає лише за райони з 4 Потребами.'],
  EDU: ['At Night every hero gets 1 Labor.', 'Уночі кожен герой отримує 1 Працю.'],
  LOG: ['Move to any district; Invest from anywhere (capacity 2+).', 'Рух у будь-який район; Внесок звідки завгодно (від Потужності 2).']
};
var NAMES = {
  sys: { ENE: ['Energy', 'Енергія'], HEA: ['Health', 'Здоров’я'], HOU: ['Housing', 'Житло'], EDU: ['Education', 'Освіта'], LOG: ['Logistics', 'Логістика'] },
  res: { M: ['Materials', 'Матеріали'], L: ['Labor', 'Праця'], F: ['Funds', 'Кошти'] },
  d: { HIL: ['Hillside', 'Пагорби'], UNI: ['University Quarter', 'Університет'], RAIL: ['Rail Yards', 'Залізничне депо'], RIV: ['Riverside', 'Набережна'], MKT: ['Market Square', 'Ринкова площа'],
       IND: ['Industrial Belt', 'Промзона'], SUB: ['Garden Suburbs', 'Садові передмістя'], OLD: ['Old Town', 'Старе місто'], PORT: ['Port', 'Порт'] }
};
var LANGS = ['en', 'ua'];
var UI = { lang: 'en', G: null, screen: 'setup', mode: null, undo: [], flash: {}, crisisChoice: {}, setup: null, players: 3, finishedAt: null, seenOver: false, quiet: false, modal: null, nightIncome: {}, nightRad: true };
try { var sl = localStorage.getItem('rebuilders.lang'); if (sl === 'en' || sl === 'ua') { UI.lang = sl; } } catch (e) { /* storage may be blocked */ }
if (qs.get('lang') === 'en' || qs.get('lang') === 'ua') { UI.lang = qs.get('lang'); }
else if (qs.get('lang') === 'uk') { UI.lang = 'ua'; }
function li() { return UI.lang === 'ua' ? 1 : 0; }
function t(key, vars) {
  var e = P[key];
  var s = e ? (e[li()] || e[0]) : key;
  if (vars) { s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; }); }
  return s;
}
function nm(kind, id) { var e = NAMES[kind][id]; return e ? e[li()] : id; }
function gl(k) { return GLOSS[k][li()]; }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]; }); }
function sgn(n) { return n > 0 ? '+' + n : (n < 0 ? '−' + (-n) : '0'); }
function G() { return UI.G; }

// ============================================================== icons and small widgets
var ICON = {
  ENE: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
  HEA: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  HOU: '<path d="M12 3 2 12h3v9h5v-6h4v6h5v-9h3z"/>',
  EDU: '<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z"/>',
  LOG: '<path d="M2 6h12v9H2zM14 9h4l4 3v3h-8z"/><circle cx="7" cy="17" r="2.2"/><circle cx="18" cy="17" r="2.2"/>',
  heart: '<path d="M12 21s-8-5.4-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.600-8 11-8 11z"/>',
  exo: '<path d="M3 11h11V6l7 6-7 6v-5H3z"/>',
  person: '<circle cx="12" cy="7" r="4"/><path d="M4 22c0-5 3.500-8 8-8s8 3 8 8z"/>',
  bld: '<path d="M4 21V9l8-6 8 6v12h-5v-6H9v6z"/>',
  shield: '<path d="M12 2 4 5v6c0 5 3.500 9 8 11 4.500-2 8-6 8-11V5z"/>',
  star: '<path d="m12 2 3 7 7 .6-5.300 4.700 1.600 7.200L12 17.800 5.700 21.500l1.600-7.200L2 9.600 9 9z"/>',
  check: '<path d="M4 12.500 9.500 18 20 6.500" fill="none" stroke="currentColor" stroke-width="3"/>',
  flag: '<path d="M5 2v20M5 3h13l-3 4 3 4H5" />',
  crown: '<path d="M3 19h18l1-12-5 4-5-7-5 7-5-4z"/>'
};
function svg(name, cls) { return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICON[name] || '') + '</svg>'; }
function lum(hex) { var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
function ink(hex) { return lum(hex) > 0.62 ? '#2b2200' : '#ffffff'; }
function sysColor(s) { return C.systems[s].color; }
function tip(txt) { return ' data-tip="' + esc(txt) + '"'; }
function term(k, label) { return '<span class="term"' + tip(gl(k)) + '>' + esc(label) + '</span>'; }
function sysChip(s, extra) {
  var c = sysColor(s);
  return '<span class="chip sys s-' + s + '" style="--c:' + c + ';--ink:' + ink(c) + '"' + tip(nm('sys', s)) + '>' + svg(C.systems[s].icon === 'bolt' ? 'ENE' : s) + (extra || '') + '</span>';
}
var LETTER = { ENE: 'E', HEA: 'H', HOU: 'R', EDU: 'S', LOG: 'T' };   // one distinct letter per colour (icons differ too): helps colour-blind players
function needTok(s) {
  var c = sysColor(s);
  return '<span class="need s-' + s + '" style="--c:' + c + ';--ink:' + ink(c) + '"' + tip(gl('need') + ' — ' + nm('sys', s)) + '>' + svg(s) + '<b>' + LETTER[s] + '</b></span>';
}
function resChip(r, n, plain) {
  var c = C.resources[r].color;
  return '<span class="res r-' + r + '" style="--c:' + c + '"' + tip(gl(r)) + '><i>' + r + '</i>' + (n !== undefined && n !== null ? '<b>' + n + '</b>' : '') + '</span>';
}
function resList(o) {
  var out = [];
  RES.forEach(function (r) { if (o[r]) { out.push(resChip(r, o[r])); } });
  return out.join(' ');
}
function dName(i) { return nm('d', W.ids[i]); }
function dNameId(id) { return nm('d', id); }
function heroInit(i) { var n = ROLE[G().heroes[i].id].name.split(' '); return n[0].charAt(0) + (n[1] ? n[1].charAt(0) : ''); }
function heroColor(i) { var id = typeof i === 'number' ? G().heroes[i].id : i; var r = ROLE[id]; return r.system ? sysColor(r.system) : '#5b6c8f'; }
function heroName(i) { return ROLE[G().heroes[i].id].name.split(' ')[0]; }
function heroDot(i, extra) {
  var c = heroColor(i);
  return '<span class="hdot ' + (extra || '') + '" style="--c:' + c + ';--ink:' + ink(c) + '"' + tip(ROLE[G().heroes[i].id].name + ', ' + ROLE[G().heroes[i].id].title) + '>' + esc(heroInit(i)) + '</span>';
}
function pips(n, max, cls) {
  var s = '';
  for (var i = 0; i < max; i++) { s += '<i class="pip ' + (cls || '') + (i < n ? ' on' : '') + '"></i>'; }
  return s;
}

// ============================================================== effect texts (dilemma, crisis, echo) in words
function effText(e) {
  var ds = function (id) { return '<b>' + esc(dNameId(id)) + '</b>'; };
  var s = function (id) { return '<b style="color:' + sysColor(id) + '">' + esc(nm('sys', id)) + '</b>'; };
  var loc = li();
  switch (e.type) {
    case 'hope': return loc ? 'Надія ' + sgn(e.n) : 'Hope ' + sgn(e.n);
    case 'capacity': return loc ? 'Потужність ' + s(e.system) + ' ' + sgn(e.n) : s(e.system) + ' capacity ' + sgn(e.n);
    case 'gain': return loc ? 'Отримати ' + resList(e.res) + ' (команда ділить як хоче)' : 'Gain ' + resList(e.res) + ' (the team splits them freely)';
    case 'pay': return loc ? 'Заплатити ' + resList(e.res) + ' (якщо команда не може: не платить нічого, Надія −1)' : 'Pay ' + resList(e.res) + ' (if the team cannot pay it all: pay nothing, Hope −1)';
    case 'need': return loc ? e.n + ' Потреб(и) ' + s(e.system) + ' у районі ' + ds(e.district) : 'Place ' + e.n + ' ' + s(e.system) + ' Need in ' + ds(e.district);
    case 'remove_need': return loc ? 'Прибрати до ' + e.n + ' Потреб ' + s(e.system) + ' будь-де (обираєте ви)' : 'Remove up to ' + e.n + ' ' + s(e.system) + ' Need anywhere (you choose)';
    case 'remove_all_need': return loc ? 'Прибрати всі Потреби з району ' + ds(e.district) : 'Remove all Need from ' + ds(e.district);
    case 'exodus': return loc ? 'Виїзд з району ' + ds(e.district) + ': населення −1, +1 жетон Виїзду, Надія −1' : 'Exodus from ' + ds(e.district) + ': population −1, +1 Exodus token, Hope −1';
    case 'add_echo': return loc ? 'Замішати 1 Відлуння ' + s(e.system) + ' у колоду Криз (нічого, якщо не лишилось)' : 'Shuffle 1 ' + s(e.system) + ' Echo into the Crisis deck (nothing if none is left)';
    case 'resolve':
      if (e.role === 'all') { return loc ? 'Усі герої: Рішучість ' + sgn(e.n) : 'All heroes: Resolve ' + sgn(e.n); }
      return (loc ? ROLE[e.role].name + ': Рішучість ' : ROLE[e.role].name + ': Resolve ') + sgn(e.n);
    default: return esc(e.type);
  }
}
function belowText(b) {
  var loc = li();
  if (b.type === 'hope') { return loc ? 'Надія ' + sgn(b.n) : 'Hope ' + sgn(b.n); }
  if (b.type === 'capacity') { return loc ? 'Потужність ' + esc(nm('sys', b.system)) + ' ' + sgn(b.n) : esc(nm('sys', b.system)) + ' capacity ' + sgn(b.n); }
  if (b.type === 'resolve') { return loc ? 'Усі герої: Рішучість ' + sgn(b.n) : 'All heroes: Resolve ' + sgn(b.n); }
  if (b.type === 'discard_each') { return loc ? 'Кожен герой скидає ' + b.n + ' ресурс (найчисленніший)' : 'Each hero discards ' + b.n + ' resource (the one held most)'; }
  return esc(b.type);
}
function echoExtraText(x) {
  var loc = li();
  if (x.type === 'hope') { return loc ? 'Надія ' + sgn(x.n) : 'Hope ' + sgn(x.n); }
  if (x.type === 'capacity_if_below') { return loc ? 'Якщо Потужність ' + esc(nm('sys', x.system)) + ' < ' + x.below + ': ' + sgn(x.n) : 'If ' + esc(nm('sys', x.system)) + ' capacity < ' + x.below + ': ' + sgn(x.n); }
  return esc(x.type);
}

// ============================================================== event log formatting
function fmtEvent(e) {
  var g = G(), loc = li(), r;
  var D = function (i) { return '<b>' + esc(dName(i)) + '</b>'; };
  var H = function (i) { return '<b style="color:' + heroColor(i) + '">' + esc(heroName(i)) + '</b>'; };
  var S = function (id) { return '<b style="color:' + sysColor(id) + '">' + esc(nm('sys', id)) + '</b>'; };
  var srcTxt = function (src) {
    if (!src) { return ''; }
    var k = String(src).split(':')[0];
    var m = { crisis: ['crisis', 'криза'], echo: ['Echo', 'Відлуння'], dilemma: ['Dilemma', 'Дилема'], 'break': ['breaking point', 'точка зламу'], night_crowded: ['crowded district', 'переповнений район'],
              night_weary: ['exhaustion', 'виснаження'], night_calm: ['Radio Hour', 'Дитяче радіо'], rally: ['Rally', 'Збори'], broadcast: ['Broadcast', 'Ефір'], quickfix: ['no Echo left', 'Відлунь не лишилось'],
              project: ['Project', 'Проєкт'], night: ['Night', 'Ніч'] };
    return m[k] ? ' <span class="src">(' + m[k][loc] + ')</span>' : '';
  };
  switch (e.k) {
    case 'week_start': return { cls: 'wk', html: t('week', { w: e.week, n: g.P.weeks }) };
    case 'dilemma_choice': {
      var dl = DIL[e.id];
      return { cls: 'dec', html: (loc ? 'Дилема «' : 'Dilemma “') + esc(dl.title) + (loc ? '»: ' : '”: ') + e.opt + ' — ' + esc(dl[e.opt].label) };
    }
    case 'hope': return { cls: e.n < 0 ? 'bad' : 'good', html: t('hope') + ' ' + sgn(e.n) + ' (' + e.from + '→' + e.to + ')' + srcTxt(e.src) };
    case 'rad_cancel': return { cls: 'good', html: loc ? 'Сол скасовує втрату Надії' : 'Sol cancels a Hope loss' };
    case 'cap': return { cls: e.n < 0 ? 'bad' : 'good', html: (loc ? 'Потужність ' : '') + S(e.s) + (loc ? ' ' : ' capacity ') + sgn(e.n) + ' (' + e.from + '→' + e.to + ')' };
    case 'resolve': return { cls: e.n < 0 ? 'bad' : 'good', html: H(e.hero) + ' ' + t('hero.resolve') + ' ' + sgn(e.n) + ' → ' + e.to };
    case 'burnout': return { cls: 'bad', html: H(e.hero) + (loc ? ' вигорає: наступного тижня на 2 дії менше' : ' burns out: 2 fewer actions next week') };
    case 'lost': return { cls: 'bad', html: D(e.d) + (loc ? ' втрачено: Руїни' : ' is lost: Ruins') };
    case 'break': return { cls: 'bad', html: (loc ? 'Точка зламу в ' : 'Breaking point in ') + D(e.d) + ': ' + (e.token ? (loc ? 'жетон Виїзду' : 'Exodus token') : (loc ? 'без жетона Виїзду' : 'no Exodus token')) + ', ' + (e.pop ? (loc ? 'населення −1' : 'population −1') : (loc ? 'населення збережено' : 'population kept')) + (e.shield ? (e.shield === 'fh' ? (loc ? ' (Польова лікарня)' : ' (Field Hospital)') : (loc ? ' (Здоров’я 3)' : ' (Health 3)')) : '') };
    case 'need_add': return { cls: 'minor', html: '+1 ' + S(e.s) + ' → ' + D(e.d) };
    case 'need_rm': return { cls: 'minor', html: '−1 ' + S(e.s) + ' ← ' + D(e.d) };
    case 'need_clear': return { cls: 'minor', html: (loc ? 'Прибрано всі Потреби: ' : 'All Need removed: ') + D(e.d) };
    case 'exodus': return { cls: 'bad', html: (loc ? 'Виїзд з ' : 'Exodus from ') + D(e.d) };
    case 'res': {
      var parts = [];
      RES.forEach(function (rr, i) { if (e.d[i]) { parts.push(sgn(e.d[i]) + ' ' + rr); } });
      return { cls: 'minor', html: H(e.hero) + ': ' + parts.join(' ') };
    }
    case 'cannot_pay': return { cls: 'bad', html: loc ? 'Команда не може заплатити: нічого не платить' : 'The team cannot pay: nothing is paid' };
    case 'echo_insert': return { cls: 'bad', html: e.ok ? (loc ? 'Відлуння ' : 'Echo ') + S(e.s) + (loc ? ' замішано в колоду Криз' : ' shuffled into the Crisis deck') : (loc ? 'Відлунь ' + nm('sys', e.s) + ' не лишилось' : 'No ' + nm('sys', e.s) + ' Echo left') };
    case 'reshuffle': return { cls: 'minor', html: loc ? 'Колоду Криз перетасовано зі скиду' : 'Crisis deck reshuffled from the discard' };
    case 'crisis': return { cls: e.mitigated ? 'good' : 'bad', html: esc(CR[e.id].name) + ': ' + (loc ? 'Потужність ' : 'capacity ') + e.cap + (e.mitigated ? ' ≥ ' : ' < ') + e.thr + (e.mitigated ? (loc ? ' (пом’якшено)' : ' (mitigated)') : '') + (e.ilse ? (loc ? ' [Ілзе +1]' : ' [Ilse +1]') : '') };
    case 'echo': return { cls: 'bad', html: (loc ? 'Відлуння «' : 'Echo “') + esc(ECHO[e.id].name) + (loc ? '»' : '”') + (e.d !== null ? ': 2 → ' + D(e.d) + (e.d2 !== null ? ', 1 → ' + D(e.d2) : '') : '') };
    case 'turn_start': return { cls: 'turn', html: H(e.hero) + (loc ? ': хід, дій ' : ': turn, ') + e.actions + (loc ? '' : ' actions') };
    case 'act': return actEvent(e, H, D, S);
    case 'project_done': return { cls: 'good', html: (loc ? 'Проєкт завершено: ' : 'Project completed: ') + '<b>' + esc(PROJ[e.id].name) + '</b>' };
    case 'project_open': return { cls: 'minor', html: (loc ? 'Новий Проєкт: ' : 'New Project: ') + esc(PROJ[e.id].name) };
    case 'night_start': return { cls: 'wk', html: t('ph.night') + ' — ' + t('week', { w: e.week, n: g.P.weeks }) };
    case 'night_crowded': return { cls: 'minor', html: D(e.d) + ': ' + e.n + (loc ? ' Потреб(и): переповнено' : ' Need: crowded') };
    case 'night_weary': return { cls: 'minor', html: (loc ? 'Виснаження: ' : 'Exhaustion: ') + e.total + (loc ? ' Потреб на полі' : ' Need on the board') };
    case 'night_remove': return { cls: 'good', html: (loc ? 'Будівля прибирає ' : 'Building removes ') + e.n + ' ' + S(e.s) + ' ← ' + D(e.d) };
    case 'night_income': return { cls: 'good', html: H(e.hero) + (loc ? ' отримує ' : ' gains ') + resListSigned(e.d) };
    case 'night_calm': return { cls: 'good', html: loc ? 'Дитяче радіо: жодного району з 4 Потребами' : 'Children’s Radio Hour: no district with 4 Need' };
    case 'night_resolve': return { cls: 'bad', html: H(e.hero) + (loc ? ': Рішучість −' : ': Resolve −') + e.lose + ' (' + e.why.map(function (w) { return w === 'burden' ? (loc ? 'тягар' : 'burden') : (loc ? 'район з 2+ Потребами' : 'district with 2+ Need'); }).join(', ') + ')' };
    case 'night_edu': return { cls: 'good', html: H(e.hero) + (loc ? ': +1 Праця (Освіта 3)' : ': +1 Labor (Education 3)') };
    case 'burnout_end': return { cls: 'minor', html: H(e.hero) + (loc ? ' відновлюється: Рішучість ' : ' recovers: Resolve ') + e.resolve };
    case 'chair': return { cls: 'minor', html: (loc ? 'Жетон Голови ради: ' : 'Chair token: ') + H(e.hero) };
    case 'end': return { cls: e.win ? 'good' : 'bad', html: e.win ? t('end.win') : t('end.lose') };
    default: return null;
  }
}
function resListSigned(d) { var p = []; RES.forEach(function (r, i) { if (d[i]) { p.push(sgn(d[i]) + ' ' + r); } }); return p.join(' '); }
function actEvent(e, H, D, S) {
  var loc = li(), who = H(e.hero), body = '';
  switch (e.type) {
    case 'move': body = (loc ? 'йде до ' : 'moves to ') + D(e.to) + (e.free ? (loc ? ' (безкоштовно)' : ' (free)') : ''); break;
    case 'gather': body = (loc ? 'збирає ' : 'gathers ') + e.got.join('') + (loc ? ' у ' : ' in ') + D(e.d); break;
    case 'relieve': body = (loc ? 'допомагає в ' : 'relieves in ') + D(e.d) + ': ' + e.colors.map(function (c) { return S(c); }).join(', '); break;
    case 'quickFix': body = (loc ? 'Швидка латка ' : 'Quick Fix ') + S(e.color) + ' ×' + e.n + (loc ? ' у ' : ' in ') + D(e.d) + ' (' + (loc ? 'платить ' : 'pays ') + e.pay + ')'; break;
    case 'invest': body = (loc ? 'вкладає ' : 'invests ') + resListSigned(e.cnt) + (loc ? ' у «' : ' in “') + esc(PROJ[e.project].name) + (loc ? '»' : '”'); break;
    case 'share': body = (loc ? 'віддає ' : 'gives ') + resListSigned([e.amounts.M, e.amounts.L, e.amounts.F]) + (loc ? ' герою ' : ' to ') + H(e.to); break;
    case 'rally': body = loc ? 'Збори: 2 Кошти' : 'Rally: pays 2 Funds'; break;
    case 'broadcast': body = loc ? 'в ефірі' : 'goes on air'; break;
    default: body = esc(e.type);
  }
  return { cls: 'act', html: who + ' ' + body };
}

// ============================================================== engine glue
function snapshotUndo() { UI.undo.push(JSON.stringify(UI.G)); if (UI.undo.length > 60) { UI.undo.shift(); } }
function noteFlash(events) {
  events.forEach(function (e) {
    if (typeof e.d === 'number') { UI.flash[e.d] = 1; }
    if (typeof e.d2 === 'number') { UI.flash[e.d2] = 1; }
    if (typeof e.to === 'number' && e.k === 'act') { UI.flash[e.to] = 1; }
  });
}
function call(fn, opts) {
  opts = opts || {};
  var g = G(), n0 = g.log.length, res;
  try { res = fn(); }
  catch (err) {
    if (err && err.illegal) { toast(t('toast.error', { m: err.message.replace(/^illegal: /, '') })); }
    else { console.error(err); toast(String(err && err.message || err)); }
    return null;
  }
  noteFlash(g.log.slice(n0));
  if (!opts.quiet) { after(); }
  return res;
}
function after() {
  var g = G();
  if (g.phase === 'crises' && g.crisis && !g.crisis.current && !UI.quiet) {
    try { E.revealCrisis(g); resetCrisisChoice(); } catch (e) { console.error(e); }
  }
  if (g.phase !== 'actions') { UI.mode = null; }
  if (g.phase === 'over' && !UI.finishedAt) { UI.finishedAt = Date.now(); }
  render();
  if (UI.quiet) { return; }
  if (g.phase === 'dilemma') { showDilemma(); }
  else if (g.phase === 'over') { if (!UI.seenOver) { UI.seenOver = true; showEnd(); } }
}
function resetCrisisChoice() { UI.crisisChoice = { useIlse: true, echoDistrict: null, echoNeighbor: null }; }
function actionCall(action, opts) {
  snapshotUndo();
  var r = call(function () { return E.applyAction(G(), action); }, opts);
  if (r === null) { UI.undo.pop(); }
  return r;
}

// ============================================================== toasts, tooltips, modals
function toast(msg) {
  var el = document.getElementById('toast');
  if (!el) { return; }
  el.textContent = msg; el.className = 'toast show';
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { el.className = 'toast'; }, 2600);
}
var tipEl = null;
function initTips() {
  tipEl = document.createElement('div'); tipEl.id = 'tip'; document.body.appendChild(tipEl);
  var show = function (el, x, y) {
    tipEl.textContent = el.getAttribute('data-tip');
    tipEl.style.display = 'block';
    var w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var left = Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8);
    var top = y + 18; if (top + h > window.innerHeight - 6) { top = y - h - 14; }
    tipEl.style.left = left + 'px'; tipEl.style.top = Math.max(6, top) + 'px';
  };
  document.addEventListener('mouseover', function (ev) { var el = ev.target.closest && ev.target.closest('[data-tip]'); if (el) { show(el, ev.clientX, ev.clientY); } else { tipEl.style.display = 'none'; } });
  document.addEventListener('mousemove', function (ev) { if (tipEl.style.display === 'block') { var el = ev.target.closest && ev.target.closest('[data-tip]'); if (el) { show(el, ev.clientX, ev.clientY); } } });
  document.addEventListener('click', function (ev) { var el = ev.target.closest && ev.target.closest('[data-tip]'); if (el && window.matchMedia('(hover: none)').matches) { show(el, ev.clientX, ev.clientY); setTimeout(function () { tipEl.style.display = 'none'; }, 2600); } });
  window.addEventListener('scroll', function () { tipEl.style.display = 'none'; }, true);
}
// modal: spec = { title, cls, render(m) -> {html, buttons:[{id,label,cls,disabled}]}, onClick(name, el, m), onButton(id, m), dismiss }
function openModal(spec) {
  closeModal();
  var root = document.getElementById('modal-root');
  var m = { spec: spec, state: spec.state || {}, root: root, update: null, close: closeModal };
  m.update = function () {
    var r = spec.render(m);
    var btns = (r.buttons || []).map(function (b) { return '<button class="btn ' + (b.cls || '') + '" data-mb="' + b.id + '"' + (b.disabled ? ' disabled' : '') + '>' + b.label + '</button>'; }).join('');
    root.innerHTML = '<div class="modal-back"' + (spec.dismiss ? ' data-mdismiss="1"' : '') + '><div class="modal ' + (spec.cls || '') + '" role="dialog" aria-modal="true"><h2>' + (spec.title || '') + '</h2><div class="mbody">' + r.html + '</div><div class="mbtns">' + btns + '</div></div></div>';
    var back = root.querySelector('.modal-back'); if (back && m.scroll !== undefined) { var mb = root.querySelector('.modal'); if (mb) { mb.scrollTop = m.scroll; } }
  };
  UI.modal = m;
  m.update();
  return m;
}
function closeModal() { UI.modal = null; var root = document.getElementById('modal-root'); if (root) { root.innerHTML = ''; } }
document.addEventListener('click', function (ev) {
  var m = UI.modal; if (!m) { return; }
  var b = ev.target.closest('[data-mb]');
  if (b && !b.disabled) { if (m.spec.onButton) { m.spec.onButton(b.getAttribute('data-mb'), m); } return; }
  var c = ev.target.closest('#modal-root [data-m]');
  if (c) { var mod = document.querySelector('#modal-root .modal'); m.scroll = mod ? mod.scrollTop : 0; if (m.spec.onClick) { m.spec.onClick(c.getAttribute('data-m'), c, m); } return; }
  if (ev.target.hasAttribute && ev.target.hasAttribute('data-mdismiss')) { closeModal(); }
});

// ============================================================== rendering: map
function projectsByDistrict() {
  var map = {};
  G().done.forEach(function (pid) { var id = PROJ[pid].district; (map[id] = map[id] || []).push(pid); });
  return map;
}
function crisisTargets() {   // districts highlighted for the revealed card: [{d, n, kind}]
  var g = G(), out = [];
  if (g.phase !== 'crises' || !g.crisis || !g.crisis.current) { return out; }
  var cur = g.crisis.current;
  if (cur.kind === 'crisis') {
    var c = CR[cur.id], s = E.SI[c.system], ecap = cur.baseCap + (cur.ilsePossible && UI.crisisChoice.useIlse !== false ? 1 : 0);
    var mit = ecap >= c.threshold;
    c.targets.forEach(function (tg, i) { if (!mit || i === 0) { out.push({ d: W.idx[tg.d], n: tg.n }); } });
  } else {
    var sp = E.crisisChoiceSpec(g);
    if (sp && sp.districts.length) {
      var best = UI.crisisChoice.echoDistrict !== null && sp.districts.indexOf(UI.crisisChoice.echoDistrict) >= 0 ? UI.crisisChoice.echoDistrict : sp.districts[0];
      out.push({ d: best, n: 2 });
      var nb = sp.neighbors[best] || [];
      var nbc = UI.crisisChoice.echoNeighbor !== null && nb.indexOf(UI.crisisChoice.echoNeighbor) >= 0 ? UI.crisisChoice.echoNeighbor : nb[0];
      if (nbc !== undefined) { out.push({ d: nbc, n: 1 }); }
    }
  }
  return out;
}
function tileHTML(d) {
  var g = G(), x = g.d[d], id = W.ids[d], meta = DM[id], cls = ['tile'], i;
  var totN = E.tot(g, d), hl = {}, moveOK = {};
  if (UI.mode === 'move' && g.phase === 'actions') { E.moveTargets(g, g.turn.hero).forEach(function (q) { moveOK[q] = 1; }); }
  crisisTargets().forEach(function (tg) { hl[tg.d] = tg.n; });
  if (x.lost) { cls.push('lost'); }
  if (totN >= 3 && !x.lost) { cls.push('crowded'); }
  if (totN >= x.dcap && !x.lost) { cls.push('full'); }
  if (hl[d]) { cls.push('target'); }
  if (moveOK[d]) { cls.push('movable'); }
  if (UI.flash[d]) { cls.push('flash'); }
  var here = [];
  g.heroes.forEach(function (h, hi) { if (h.loc === d) { here.push(hi); } });
  if (g.phase === 'actions' && g.turn && g.heroes[g.turn.hero].loc === d) { cls.push('here'); }
  var needs = '';
  for (var s = 0; s < 5; s++) { for (i = 0; i < x.need[s]; i++) { needs += needTok(SYS[s]); } }
  for (i = totN; i < Math.min(x.dcap, 4); i++) { needs += '<span class="slot"></span>'; }
  var pop = '';
  for (i = 0; i < W.pop0[d]; i++) { pop += '<span class="pp' + (i < x.pop ? ' on' : '') + '">' + svg('person') + '</span>'; }
  var gather = meta.gather.map(function (r) { return resChip(r); }).join('');
  var blds = (projectsByDistrict()[id] || []).map(function (pid) { return '<span class="bld"' + tip(PROJ[pid].name + ': ' + PROJ[pid].text) + '>' + svg('bld') + '<em>' + esc(PROJ[pid].name) + '</em></span>'; }).join('');
  var imm = g.fx.immune.filter(function (q) { return q[0] === d; }).map(function (q) { return '<span class="imm"' + tip(t('tile.immune', { s: nm('sys', SYS[q[1]]) })) + '>' + svg('shield') + '</span>'; }).join('');
  var hdots = here.map(function (hi) { return heroDot(hi, g.phase === 'actions' && g.turn.hero === hi ? 'cur' : ''); }).join('');
  var badges = '';
  if (x.gathered && !x.lost) { badges += '<span class="badge gathered"' + tip(gl('gathered')) + '>' + svg('check') + t('tile.gathered') + '</span>'; }
  if (x.exo) { badges += '<span class="badge exo"' + tip(t('tile.exo', { n: x.exo })) + '>' + svg('exo') + x.exo + '</span>'; }
  var tgt = hl[d] ? '<span class="tgt">+' + hl[d] + '</span>' : '';
  var capTxt = '<span class="cap' + (totN >= x.dcap ? ' full' : (totN >= 3 ? ' crowd' : '')) + '"' + tip(t('tile.need', { n: totN, c: x.dcap }) + (totN >= x.dcap ? '. ' + t('tile.full') : (totN >= 3 ? '. ' + t('tile.crowded') : ''))) + '>' + totN + '/' + x.dcap + '</span>';
  return '<div class="' + cls.join(' ') + '" data-a="tile" data-d="' + d + '">' +
    '<div class="t-top"><span class="t-name">' + esc(nm('d', id)) + '</span><span class="t-pop"' + tip(t('tile.pop', { p: x.pop, p0: W.pop0[d] })) + '>' + pop + '</span></div>' +
    (x.lost ? '<div class="ruins">' + t('tile.ruins') + '</div>' : '<div class="t-mid"><span class="t-gather"' + tip(loc2('gather')) + '>' + gather + '</span>' + capTxt + '</div>') +
    '<div class="t-needs">' + needs + '</div>' +
    '<div class="t-low"><span class="t-heroes">' + hdots + '</span><span class="t-badges">' + imm + badges + '</span></div>' +
    (blds ? '<div class="t-bld">' + blds + '</div>' : '') + tgt + '</div>';
}
function loc2(k) { return { gather: li() ? 'Збір дає ці ресурси (раз на тиждень на район)' : 'Gathering here gives these resources (once per week per district)' }[k]; }
function mapHTML() {
  var h = '';
  for (var d = 0; d < 9; d++) { h += tileHTML(d); }
  return '<div class="map">' + h + '</div>';
}

// ============================================================== rendering: city, projects, heroes, log
function trackBoxes(n, cur, cls, labelFn) {
  var s = '';
  for (var i = 0; i < n; i++) { s += '<i class="box ' + (cls || '') + (i <= cur ? ' on' : '') + (i === cur ? ' now' : '') + '">' + (labelFn ? labelFn(i) : '') + '</i>'; }
  return s;
}
function cityHTML() {
  var g = G(), P2 = g.P, i, s;
  var hope = '<div class="trk"><span class="trk-l">' + svg('heart', 'hp') + term('hope', t('hope')) + ' <b>' + g.hope + '</b>/' + P2.max_hope + '</span><span class="boxes hope">' +
    (function () { var o = ''; for (i = 0; i <= P2.max_hope; i++) { o += '<i class="box' + (i > 0 && i <= g.hope ? ' on' : '') + (i === g.hope ? ' now' : '') + (i === 0 ? ' zero' : '') + (i === P2.win_min_hope ? ' goal' : '') + '"' + (i === 0 ? tip(li() ? 'Надія 0: поразка' : 'Hope 0: defeat') : (i === P2.win_min_hope ? tip(li() ? 'Мінімум Надії для перемоги' : 'Minimum Hope to win') : '')) + '>' + i + '</i>'; } return o; })() + '</span></div>';
  var exo = '<div class="trk"><span class="trk-l">' + svg('exo', 'ex') + term('exodus', t('exodus')) + ' <b>' + g.exodus + '</b>/' + P2.exodus_limit + '</span><span class="boxes exo">' +
    (function () { var o = ''; for (i = 1; i <= P2.exodus_limit; i++) { o += '<i class="box' + (i <= g.exodus ? ' on' : '') + (i === P2.exodus_limit ? ' zero' : '') + '">' + (i === P2.exodus_limit ? '✕' : '') + '</i>'; } return o; })() + '</span></div>';
  var weeks = '<div class="trk"><span class="trk-l">' + t('weeks') + '</span><span class="boxes weeks">' +
    (function () { var o = ''; for (i = 1; i <= P2.weeks; i++) { o += '<i class="wbox' + (i === g.week ? ' now' : (i < g.week ? ' past' : '')) + '"><b>' + i + '</b><em>' + E.crisesInWeek(g, i) + '</em></i>'; } return o; })() + '</span></div>';
  var caps = '<div class="caps">' + SYS.map(function (sy, si) {
    var c = g.cap[si], eff = g.fx.thr[si];
    var pp = '';
    for (var k = 1; k <= P2.cap_max; k++) { pp += '<i class="cp' + (k <= c ? ' on' : '') + (k === P2.thr_bonus_cap3 ? ' b3' : '') + '"' + (k === P2.thr_bonus_cap3 ? tip(gl('bonus3') + ': ' + BONUS3[sy][li()]) : '') + '>' + (k === P2.thr_bonus_cap3 ? '★' : '') + '</i>'; }
    return '<div class="caprow s-' + sy + '" style="--c:' + sysColor(sy) + ';--ink:' + ink(sysColor(sy)) + '">' + sysChip(sy) + '<span class="cn"' + tip(gl('capacity')) + '>' + esc(nm('sys', sy)) + '</span><span class="cps">' + pp + '</span><b class="cv">' + c + '</b>' +
      (eff ? '<span class="cb"' + tip(li() ? 'Будівля: Потужність у Кризах +' + eff : 'Building: counts +' + eff + ' in Crises') + '>+' + eff + '</span>' : '') +
      (c >= P2.thr_bonus_cap3 ? '<span class="bon"' + tip(BONUS3[sy][li()]) + '>★</span>' : '') + '</div>';
  }).join('') + '</div>';
  var n3 = E.nAt3(g);
  var goal = '<div class="goal">' + t('win.goal', { n: P2.weeks, h: P2.win_min_hope, x: P2.exodus_limit, s: P2.win_systems_at_3 }) + ' <b>' + t('win.now', { a: n3, b: P2.win_systems_at_3 }) + '</b></div>';
  return '<section class="card city"><h3>' + t('city') + '</h3>' + hope + exo + weeks + caps + goal + '</section>';
}
function projectsHTML() {
  var g = G(), hi = g.phase === 'actions' ? g.turn.hero : -1;
  var cards = g.row.map(function (pid) {
    var p = PROJ[pid], cost = E.projectCost(g, pid), prog = E.projectProg(g, pid), rem = E.projectRemaining(g, pid);
    var s = p.system, pre = E.prereqList(g, pid), c = sysColor(s);
    var costH = RES.map(function (r, i) {
      if (!cost[i]) { return ''; }
      var pp = ''; for (var k = 0; k < cost[i]; k++) { pp += '<i class="cp r-' + r + (k < prog[i] ? ' on' : '') + '"></i>'; }
      return '<div class="cost">' + resChip(r) + '<span class="cps">' + pp + '</span><b>' + prog[i] + '/' + cost[i] + '</b></div>';
    }).join('');
    var preH = pre.map(function (q) { return '<span class="pre ' + (q.ok ? 'ok' : 'no') + '"' + tip(gl('prereq')) + '>' + t('inv.prereq', { s: nm('sys', q.s), n: q.min }) + ' (' + g.cap[E.SI[q.s]] + ')</span>'; }).join('');
    var why = hi >= 0 ? E.canInvest(g, hi, pid) : 'x';
    var btn = hi >= 0 ? '<button class="btn sm" data-a="invest" data-p="' + pid + '"' + (why ? ' disabled title="' + esc(why) + '"' : '') + '>' + t('btn.invest') + '</button>' : '';
    return '<div class="proj" style="--c:' + c + '"><div class="p-h">' + sysChip(s) + '<b class="p-n">' + esc(p.name) + '</b>' + btn + '</div><div class="p-d">' + esc(nm('d', p.district)) + '</div>' +
      '<div class="p-costs">' + costH + '</div>' + preH + '<div class="p-t">' + esc(p.text) + '</div></div>';
  }).join('');
  return '<section class="card projects"><h3>' + t('projects') + ' <small>' + g.projectDeck.length + ' ▤</small></h3>' + cards + '</section>';
}
function heroesHTML() {
  var g = G();
  var out = g.heroes.map(function (h, i) {
    var role = ROLE[h.id], cur = g.phase === 'actions' && g.turn.hero === i, chair = g.order[0] === i && g.phase !== 'over';
    var pos = g.order.indexOf(i) + 1;
    var burn = '';
    if (h.burnWeek === g.week) { burn = '<span class="warn">' + t('hero.burn.now', { n: g.P.burnout_actions_lost }) + '</span>'; }
    else if (h.burnWeek === g.week + 1) { burn = '<span class="warn">' + t('hero.burn.next') + '</span>'; }
    var color = heroColor(i);
    var acts = cur ? '<span class="hact"><b>' + g.turn.actionsLeft + '</b>/' + g.turn.base + '</span>' : '';
    var res = RES.map(function (r, k) { return resChip(r, h.res[k]); }).join('');
    var pw = '<div class="ptxt"><b>' + t('hero.power') + ':</b> ' + esc(role.power) + '<br><b>' + term('burden', t('hero.burden')) + ':</b> ' + esc(role.burden) + '</div>';
    return '<div class="hero' + (cur ? ' cur' : '') + '" style="--c:' + color + '">' +
      '<div class="h-top">' + heroDot(i, cur ? 'cur' : '') + '<div class="h-nm"><b>' + esc(role.name) + '</b><span>' + esc(role.title) + '</span></div>' +
      (role.system ? sysChip(role.system) : '<span class="chip sys s-none" style="--c:#5b6c8f;--ink:#fff"' + tip(li() ? 'Без кольору системи' : 'No system colour') + '>★</span>') +
      '<span class="h-tags">' + (chair ? '<span class="tag chair"' + tip(gl('chair')) + '>' + svg('crown') + t('hdr.chair') + '</span>' : '') + (g.phase === 'actions' ? '<span class="tag ord">#' + pos + '</span>' : '') + '</span></div>' +
      '<div class="h-mid"><span class="h-at" title="' + t('hero.at') + '">' + svg('flag') + esc(dName(h.loc)) + '</span>' + res + acts + '</div>' +
      '<div class="h-res"><span class="trk-l">' + term('resolve', t('hero.resolve')) + '</span>' + pips(h.resolve, g.P.max_resolve, 'rs') + burn + '</div>' +
      (cur ? pw : '<div class="ptxt mini" title="' + esc(role.power + ' / ' + role.burden) + '">' + esc(role.power.split(':')[0]) + '</div>') + '</div>';
  }).join('');
  return '<section class="card heroes"><h3>' + t('heroes') + '</h3>' + out + '</section>';
}
function logHTML() {
  var g = G(), items = [], last = g.log.length > 400 ? g.log.slice(-400) : g.log;
  last.forEach(function (e) {
    var f = fmtEvent(e);
    if (f) { items.push('<li class="' + f.cls + '">' + f.html + '</li>'); }
  });
  return '<section class="card logc"><h3>' + t('log') + '</h3><ol class="log" id="log">' + items.join('') + '</ol></section>';
}

// ============================================================== rendering: banner and action bar
function bannerHTML() {
  var g = G(), steps = ['dilemma', 'crises', 'actions', 'night'];
  var cur = g.phase;
  var info = '';
  if (cur === 'actions') { info = ' — ' + esc(ROLE[g.heroes[g.turn.hero].id].name) + ' (' + (g.turn.pos + 1) + '/' + g.nh + ')'; }
  if (cur === 'crises' && g.crisis) { info = ' — ' + t('crisis.title', { i: E.crisesInWeek(g, g.week) - g.crisis.left + (g.crisis.current ? 1 : 0), n: E.crisesInWeek(g, g.week) }); }
  return '<div class="banner"><span class="wkl">' + t('week', { w: g.week, n: g.P.weeks }) + '</span>' +
    steps.map(function (s, i) { return '<span class="step' + (s === cur ? ' now' : '') + (steps.indexOf(cur) > i || cur === 'over' ? ' done' : '') + '"><i>' + (i + 1) + '</i>' + t('ph.' + s) + '</span>'; }).join('<span class="arr">›</span>') +
    '<span class="binfo">' + (cur === 'over' ? t('ph.over') : info) + '</span></div>';
}
function whyNot(type) {
  var g = G(), h = g.heroes[g.turn.hero], x = g.d[h.loc];
  if (g.turn.actionsLeft < 1) { return t('why.noactions'); }
  switch (type) {
    case 'move': return t('why.nomove');
    case 'gather': return x.lost ? t('why.ruins') : (x.gathered ? t('why.gathered') : '');
    case 'relieve': return t('why.noneed');
    case 'share': return t('why.share');
    case 'rally': return t('why.rally');
    case 'broadcast': return t('why.bcast');
  }
  return '';
}
function actionBarHTML() {
  var g = G(), h;
  if (g.phase === 'over') { return '<div class="abar"><button class="btn pri" data-a="end-show">' + t('end.chronicle') + '</button></div>'; }
  if (g.phase === 'dilemma') { return '<div class="abar"><div class="hint">' + t('hint.dilemma') + '</div><button class="btn pri" data-a="dil-show">' + t('btn.reopen') + '</button></div>'; }
  if (g.phase === 'crises') { return crisisPanelHTML(); }
  if (g.phase === 'night') { return nightPanelHTML(); }
  h = g.heroes[g.turn.hero];
  var legal = E.listLegalActions(g), has = function (ty) { return legal.some(function (a) { return a.type === ty; }); };
  var hi = g.turn.hero, left = g.turn.actionsLeft;
  var btn = function (id, label, on, extra, why) { return '<button class="btn act' + (extra || '') + '" data-a="' + id + '"' + (on ? '' : ' disabled title="' + esc(why || '') + '"') + '>' + label + '</button>'; };
  var qfs = legal.filter(function (a) { return a.type === 'quickFix'; }).map(function (a) {
    return '<button class="btn act qf" data-a="do-qf" data-c="' + a.color + '"' + tip(gl('quickfix')) + '>' + sysChip(a.color) + t('act.qf') + ' ×' + g.d[h.loc].need[E.SI[a.color]] + '</button>';
  }).join('');
  var hint = UI.mode === 'move' ? t('hint.move') : (left < 1 ? t('hint.noactions') : t('hint.invest'));
  var rallyOn = has('rally'), bcOn = has('broadcast');
  var undoOn = UI.undo.length > 0;
  return '<div class="abar"><div class="a-head">' + heroDot(hi, 'cur') + '<b>' + esc(ROLE[h.id].name) + '</b><span class="a-left">' + t('hero.actions') + ': <b>' + left + '</b>/' + g.turn.base + '</span>' +
    '<span class="a-undo"><button class="btn sm ghost" data-a="undo"' + (undoOn ? '' : ' disabled') + '>↶ ' + t('btn.undo') + '</button><button class="btn sm ghost" data-a="restart"' + (undoOn ? '' : ' disabled') + '>⟲ ' + t('btn.restart') + '</button></span></div>' +
    '<div class="a-btns">' +
    btn('mode-move', (h.freeMove ? t('act.move.free') : t('act.move')) + (UI.mode === 'move' ? ' ✓' : ''), has('move'), UI.mode === 'move' ? ' on' : '', whyNot('move')) +
    btn('do-gather', t('act.gather'), has('gather'), '', whyNot('gather')) +
    btn('do-relieve', t('act.relieve'), has('relieve'), '', whyNot('relieve')) + qfs +
    btn('do-share', t('act.share') + (g.fx.freeShare ? ' (0)' : ''), has('share'), '', whyNot('share')) +
    btn('do-rally', t('act.rally') + ' (' + g.P.rally_cost + ' F)', rallyOn, '', whyNot('rally')) +
    (h.id === 'RAD' ? btn('do-broadcast', t('act.broadcast') + ' (+1 ' + t('hope') + ')', bcOn, '', whyNot('broadcast')) : '') +
    '<button class="btn pri end' + (left < 1 ? ' pulse' : '') + '" data-a="end-turn">' + t('btn.endturn') + ' ›</button></div>' +
    '<div class="hint">' + hint + '</div></div>';
}
function crisisPanelHTML() {
  var g = G(), cur = g.crisis && g.crisis.current;
  if (!cur) { return '<div class="abar"><button class="btn pri" data-a="crisis-reveal">' + t('crisis.reveal') + '</button></div>'; }
  var n = E.crisesInWeek(g, g.week), idx = n - g.crisis.left + 1, body = '', ch = UI.crisisChoice;
  if (cur.kind === 'crisis') {
    var c = CR[cur.id], s = E.SI[c.system], ecap = cur.baseCap + (cur.ilsePossible && ch.useIlse !== false ? 1 : 0), mit = ecap >= c.threshold;
    body = '<div class="cr-head">' + sysChip(c.system) + '<b class="cr-n">' + esc(c.name) + '</b><span class="cr-thr">' + t('crisis.thr', { t: c.threshold }) + ' · ' + t('crisis.cap', { s: esc(nm('sys', c.system)), c: ecap }) + '</span><span class="verdict ' + (mit ? 'ok' : 'no') + '">' + (mit ? t('crisis.first') + ' ✓' : '⚠') + '</span></div>' +
      '<div class="cr-fl">' + esc(c.flavor) + '</div>' +
      '<div class="cr-targets">' + c.targets.map(function (tg, i) { var act = !mit || i === 0; return '<span class="ctg' + (act ? ' act' : ' off') + '"' + tip(i === 0 ? t('crisis.first') : t('crisis.onlybelow')) + '>' + needTok(c.system).repeat(Math.min(tg.n, 2)) + '<b>' + esc(nm('d', tg.d)) + '</b>' + (tg.n > 1 ? ' ×' + tg.n : '') + '</span>'; }).join('') + '</div>' +
      '<div class="cr-rule">' + (mit ? t('crisis.mitigated') : t('crisis.below')) + '</div>' +
      (!mit && c.below.length ? '<div class="cr-below"><b>' + t('crisis.extra') + ':</b> ' + c.below.map(belowText).join('; ') + '</div>' : '') +
      (cur.ilsePossible ? '<label class="chk"><input type="checkbox" data-a="ilse"' + (ch.useIlse !== false ? ' checked' : '') + '> ' + t('crisis.ilse') + '</label>' : '');
  } else {
    var ex = ECHO[cur.id], sp = E.crisisChoiceSpec(g);
    var tieD = sp.districts.length > 1, best = ch.echoDistrict !== null && sp.districts.indexOf(ch.echoDistrict) >= 0 ? ch.echoDistrict : sp.districts[0];
    var nbs = sp.neighbors[best] || [], tieN = nbs.length > 1;
    body = '<div class="cr-head">' + sysChip(ex.system) + '<b class="cr-n">' + t('crisis.echo') + ': ' + esc(ex.name) + '</b><span class="verdict no">↺</span></div><div class="cr-fl">' + esc(ex.flavor) + '</div>' +
      '<div class="cr-rule">' + t('crisis.echo.rule', { s: esc(nm('sys', ex.system)) }) + '</div>' +
      (ex.extra.length ? '<div class="cr-below"><b>+</b> ' + ex.extra.map(echoExtraText).join('; ') + '</div>' : '') +
      (tieD ? '<div class="tie"><b>' + t('crisis.tie.d') + ':</b> ' + sp.districts.map(function (d) { return '<button class="btn sm' + (d === best ? ' pri' : '') + '" data-a="echo-d" data-d="' + d + '">' + esc(dName(d)) + '</button>'; }).join(' ') + '</div>' : '') +
      (tieN ? '<div class="tie"><b>' + t('crisis.tie.n') + ':</b> ' + nbs.map(function (d) { return '<button class="btn sm' + ((ch.echoNeighbor === d || (ch.echoNeighbor === null && d === nbs[0])) ? ' pri' : '') + '" data-a="echo-n" data-d="' + d + '">' + esc(dName(d)) + '</button>'; }).join(' ') + '</div>' : '');
  }
  return '<div class="abar crisis"><div class="a-head"><b>' + t('crisis.title', { i: idx, n: n }) + '</b></div>' + body + '<div class="a-btns"><button class="btn pri" data-a="crisis-resolve">' + t('btn.resolve') + ' ›</button></div></div>';
}
function nightPanelHTML() {
  var g = G(), sp = E.nightChoiceSpec(g), body = '';
  if (sp.radCancel) { body += '<label class="chk"><input type="checkbox" data-a="rad"' + (UI.nightRad !== false ? ' checked' : '') + '> ' + t('night.rad') + '</label>'; }
  if (sp.income.length) {
    body += '<div class="inc"><b>' + t('night.income') + '</b>' + sp.income.map(function (inc, i) {
      var cur = UI.nightIncome[i] || { hero: inc.defaultHero, res: inc.defaultRes };
      var heroSel = g.heroes.map(function (h, hi) { return '<option value="' + hi + '"' + (cur.hero === hi ? ' selected' : '') + '>' + esc(heroName(hi)) + '</option>'; }).join('');
      var resSel = inc.res === 'any' ? '<select data-a="inc-res" data-i="' + i + '">' + RES.map(function (r) { return '<option value="' + r + '"' + (cur.res === r ? ' selected' : '') + '>' + esc(nm('res', r)) + '</option>'; }).join('') + '</select>' : resChip(inc.res, '+' + inc.n);
      return '<div class="incrow"><select data-a="inc-hero" data-i="' + i + '">' + heroSel + '</select> ' + resSel + '</div>';
    }).join('') + '</div>';
  }
  return '<div class="abar night"><div class="a-head"><b>' + t('night.title') + '</b></div><div class="cr-rule">' + t('night.steps') + '</div>' + body + '<div class="a-btns"><button class="btn pri" data-a="night-go">' + t('btn.night') + ' ›</button></div></div>';
}

// ============================================================== rendering: whole screen
function topbarHTML() {
  return '<header class="topbar"><div class="brand"><b>' + t('app.title') + '</b><small>' + (UI.screen === 'game' ? t('week', { w: G().week, n: G().P.weeks }) : '') + '</small></div><div class="tools">' +
    (UI.screen === 'game' ? '<button class="btn sm" data-a="save">' + t('btn.save') + '</button><button class="btn sm" data-a="copyseed" title="' + esc(G().seed) + '">' + t('btn.copyseed') + '</button><button class="btn sm" data-a="copylink">' + t('btn.copylink') + '</button><button class="btn sm" data-a="new">' + t('btn.new') + '</button>' : '') +
    '<button class="btn sm" data-a="howto">' + t('btn.howto') + '</button>' +
    '<span class="lang">' + LANGS.map(function (l) { return '<button class="btn sm lg' + (UI.lang === l ? ' on' : '') + '" data-a="lang" data-l="' + l + '">' + (l === 'en' ? 'EN' : 'Українська') + '</button>'; }).join('') + '</span></div></header>';
}
function render() {
  var app = document.getElementById('app');
  document.documentElement.lang = UI.lang === 'ua' ? 'uk' : 'en';
  if (UI.screen === 'setup') { app.innerHTML = topbarHTML() + setupHTML() + footerHTML(); return; }
  var g = G();
  app.innerHTML = topbarHTML() + bannerHTML() +
    '<main class="layout"><div class="col col-c">' + mapHTML() + actionBarHTML() + '</div><div class="col col-l">' + cityHTML() + projectsHTML() + '</div><div class="col col-r">' + heroesHTML() + logHTML() + '</div></main>' + footerHTML();
  UI.flash = {};
  var lg = document.getElementById('log'); if (lg) { lg.scrollTop = lg.scrollHeight; }
}
function footerHTML() {
  if (!PUBLIC) { return '<footer>' + t('footer') + '</footer>'; }
  var c = window.REBUILDERS_CONTACT;
  return '<footer>' + t('footer.public') + (c ? '<br>' + t('footer.feedback', { c: esc(c) }) : '') + '</footer>';
}

// ============================================================== setup screen
var DEFAULT_TEAMS = { 2: ['ENG', 'SUR'], 3: ['ENG', 'SUR', 'ARC'], 4: ['ENG', 'SUR', 'ARC', 'DIS'], 5: ['ENG', 'SUR', 'ARC', 'DIS', 'RAD'] };
function heroCount() { return UI.setup.players === 1 ? 2 : UI.setup.players; }
function fixTeam() {
  var s = UI.setup, n = heroCount();
  s.heroes = s.heroes.filter(function (h, i) { return s.heroes.indexOf(h) === i; }).slice(0, n);
  DEFAULT_TEAMS[5].concat(['PRI']).forEach(function (h) { if (s.heroes.length < n && s.heroes.indexOf(h) < 0) { s.heroes.push(h); } });
}
function setupHTML() {
  var s = UI.setup, n = heroCount(), sc = C.scenario_1;
  var players = [1, 2, 3, 4, 5].map(function (p) { return '<button class="btn pill' + (s.players === p ? ' on' : '') + '" data-a="players" data-n="' + p + '">' + p + '</button>'; }).join('');
  var heroes = C.roles.map(function (r) {
    var sel = s.heroes.indexOf(r.id) >= 0, c = r.system ? sysColor(r.system) : '#5b6c8f';
    return '<div class="hcard' + (sel ? ' sel' : '') + '" data-a="pick-hero" data-h="' + r.id + '" style="--c:' + c + ';--ink:' + ink(c) + '"><div class="hc-top"><span class="hdot" style="--c:' + c + ';--ink:' + ink(c) + '">' + esc(r.name.split(' ').map(function (w) { return w.charAt(0); }).join('')) + '</span><div><b>' + esc(r.name) + '</b><span>' + esc(r.title) + '</span></div>' + (r.system ? sysChip(r.system) : '') + '</div><p>' + esc(r.power) + '</p><p class="b">' + esc(r.burden) + '</p><p class="q">“' + esc(r.quote) + '”</p></div>';
  }).join('');
  var apc = sc.actions_per_hero[String(n)];
  return '<main class="setup"><h1>' + t('app.title') + '</h1><p class="sub">' + t('app.sub') + '</p>' +
    '<section class="card"><h3>' + t('setup.players') + '</h3><div class="pills">' + players + '</div><p class="note">' + (s.players === 1 ? t('setup.solo') + ' · ' : '') + t('setup.actions', { n: apc }) + (n === 5 ? ' · ' + t('setup.extra') : '') + '</p></section>' +
    '<section class="card"><h3>' + t('setup.heroes') + ' <small>' + t('setup.selected', { n: s.heroes.length, m: n }) + '</small> <button class="btn sm" data-a="team-default">' + t('setup.default') + '</button> <button class="btn sm" data-a="team-random">' + t('setup.random') + '</button></h3><div class="hgrid">' + heroes + '</div></section>' +
    '<section class="card seedcard"><div><h3>' + t('setup.seed') + '</h3><div class="seedrow"><input id="seed" type="text" value="' + esc(s.seed) + '" placeholder="' + t('setup.seedph') + '" autocomplete="off" spellcheck="false"><button class="btn sm" data-a="seed-random">' + t('setup.random') + '</button></div></div>' +
    '<button class="btn pri big" data-a="start"' + (s.heroes.length === n ? '' : ' disabled') + '>' + t('setup.start') + '</button></section></main>';
}
function testRules() {   // ?gentle=1 (testing aid only): a huge Hope buffer so that bots and screenshots can reach week 8
  return qs.get('gentle') === '1' ? { start_hope: 30, max_hope: 40, exodus_limit: 99 } : undefined;
}
function newSeed() { var a = 'abcdefghjkmnpqrstuvwxyz23456789', s = ''; for (var i = 0; i < 6; i++) { s += a.charAt(Math.floor(Math.random() * a.length)); } return s; }
function initSetup() {
  var hs = (qs.get('heroes') || '').split(',').map(function (x) { return x.trim().toUpperCase(); }).filter(function (x) { return ROLE[x]; });
  var pl = parseInt(qs.get('players') || '', 10);
  UI.setup = { players: pl >= 1 && pl <= 5 ? pl : (hs.length >= 2 ? hs.length : 3), heroes: hs, seed: qs.get('seed') || '' };
  if (!hs.length) { UI.setup.heroes = DEFAULT_TEAMS[UI.setup.players === 1 ? 2 : UI.setup.players].slice(); }
  fixTeam();
}
function startGame() {
  var s = UI.setup, seed = (document.getElementById('seed') ? document.getElementById('seed').value : s.seed).trim() || newSeed();
  s.seed = seed;
  UI.G = E.newGame({ heroes: s.heroes.slice(), seed: seed, cards: C, rules: testRules() });
  UI.players = s.players; UI.screen = 'game'; UI.mode = null; UI.undo = []; UI.finishedAt = null; UI.seenOver = false; UI.nightIncome = {}; UI.nightRad = true;
  resetCrisisChoice();
  closeModal();
  after();
}

// ============================================================== modals: dilemma and choices
function showDilemma() {
  var g = G(); if (g.phase !== 'dilemma' || !g.dilemma) { return; }
  var dl = DIL[g.dilemma];
  openModal({
    title: t('dil.title') + ' — ' + t('week', { w: g.week, n: g.P.weeks }), cls: 'dilemma', dismiss: false,
    render: function () {
      var opt = function (k) {
        return '<div class="dopt"><div class="dopt-h"><span class="dk">' + k + '</span><b>' + esc(dl[k].label) + '</b></div><ul>' + dl[k].effects.map(function (e) { return '<li>' + effText(e) + '</li>'; }).join('') + (dl[k].effects.length ? '' : '<li class="none">' + t('dil.noeffect') + '</li>') + '</ul><button class="btn pri" data-m="pick" data-k="' + k + '">' + t('btn.choose') + ' ' + k + '</button></div>';
      };
      return { html: '<div class="dtitle">' + esc(dl.title) + '</div><p class="dtext">' + esc(dl.text) + '</p><div class="dopts">' + opt('A') + opt('B') + '</div><p class="note">' + t('dil.chair', { h: esc(ROLE[g.heroes[g.order[0]].id].name) }) + ' · ' + t('dil.tie') + '</p>', buttons: [] };
    },
    onClick: function (name, el, m) { if (name === 'pick') { var k = el.getAttribute('data-k'); closeModal(); chooseDilemma(k); } }
  });
}
function chooseDilemma(opt) {
  var g = G(), specs = E.dilemmaChoiceSpec(g, opt), fx = {}, i = 0;
  var next = function () {
    if (i >= specs.length) { UI.undo = []; call(function () { return E.resolveDilemma(G(), opt, Object.keys(fx).length ? { fx: fx } : undefined); }); return; }
    var sp = specs[i++];
    if (sp.type === 'gain') {
      if (g.nh < 2) { next(); return; }
      allocDialog({ title: t('alloc.gain'), total: sp.total, def: sp.defaultTo, holdLimit: false }, function (units) { fx[sp.idx] = { units: units }; next(); });
    } else if (sp.type === 'pay') {
      if (!sp.canPay) { next(); return; }
      var ask = false;   // ask only when the choice is real: more than one hero could pay some resource
      RES.forEach(function (r, ri) { var holders = g.heroes.filter(function (h) { return h.res[ri] > 0; }).length; if ((sp.cost[r] || 0) > 0 && holders > 1) { ask = true; } });
      if (!ask) { next(); return; }
      allocDialog({ title: t('alloc.pay'), total: sp.cost, def: sp.defaultPayers, holdLimit: true }, function (units) { fx[sp.idx] = { units: units }; next(); });
    } else if (sp.type === 'remove_need') {
      var kinds = sp.options.length, tokens = sp.options.reduce(function (a, o) { return a + o.count; }, 0);
      if (tokens <= sp.n || kinds < 2) { next(); return; }
      removeDialog(sp, function (ds) { fx[sp.idx] = { districts: ds }; next(); });
    } else { next(); }
  };
  next();
}
function allocDialog(cfg, done) {
  var g = G(), resKeys = RES.filter(function (r) { return cfg.total[r]; }), cnt = {};
  resKeys.forEach(function (r) { cnt[r] = g.heroes.map(function () { return 0; }); });
  cfg.def.forEach(function (u) { cnt[u.r][u.hero] += 1; });
  openModal({
    title: cfg.title,
    render: function () {
      var ok = true, rows = resKeys.map(function (r) {
        var a = cnt[r].reduce(function (x, y) { return x + y; }, 0), n = cfg.total[r];
        if (a !== n) { ok = false; }
        return '<div class="alloc"><div class="al-h">' + resChip(r) + ' ' + t('alloc.need', { r: esc(nm('res', r)), a: a, n: n }) + '</div>' + g.heroes.map(function (h, hi) {
          return '<span class="al-c">' + heroDot(hi) + '<button class="btn sm" data-m="dec" data-r="' + r + '" data-h="' + hi + '">−</button><b>' + cnt[r][hi] + '</b><button class="btn sm" data-m="inc" data-r="' + r + '" data-h="' + hi + '">+</button>' + (cfg.holdLimit ? '<small>/' + h.res[RES.indexOf(r)] + '</small>' : '') + '</span>';
        }).join('') + '</div>';
      }).join('');
      return { html: rows, buttons: [{ id: 'ok', label: t('btn.ok'), cls: 'pri', disabled: !ok }] };
    },
    onClick: function (name, el, m) {
      var r = el.getAttribute('data-r'), h = parseInt(el.getAttribute('data-h'), 10), tot = cnt[r].reduce(function (x, y) { return x + y; }, 0);
      if (name === 'inc') { if (tot < cfg.total[r] && (!cfg.holdLimit || cnt[r][h] < g.heroes[h].res[RES.indexOf(r)])) { cnt[r][h]++; } }
      if (name === 'dec' && cnt[r][h] > 0) { cnt[r][h]--; }
      m.update();
    },
    onButton: function (id) {
      var units = []; resKeys.forEach(function (r) { cnt[r].forEach(function (n, hi) { for (var k = 0; k < n; k++) { units.push({ r: r, hero: hi }); } }); });
      closeModal(); done(units);
    }
  });
}
function removeDialog(sp, done) {
  var g = G(), s = E.SI[sp.system], sel = {}, want = Math.min(sp.n, sp.options.reduce(function (a, o) { return a + o.count; }, 0));
  sp.defaultDistricts.forEach(function (d) { sel[d] = (sel[d] || 0) + 1; });
  openModal({
    title: t('rm.title', { n: sp.n, s: nm('sys', sp.system) }),
    render: function () {
      var a = Object.keys(sel).reduce(function (x, k) { return x + sel[k]; }, 0);
      var rows = sp.options.map(function (o) {
        return '<div class="alloc"><span class="al-c"><b>' + esc(dName(o.d)) + '</b> ' + needTok(sp.system).repeat(o.count) + '<button class="btn sm" data-m="dec" data-d="' + o.d + '">−</button><b>' + (sel[o.d] || 0) + '</b><button class="btn sm" data-m="inc" data-d="' + o.d + '">+</button></span></div>';
      }).join('');
      return { html: '<p class="note">' + t('rm.sel', { a: a, n: want }) + '</p>' + rows, buttons: [{ id: 'ok', label: t('btn.ok'), cls: 'pri', disabled: a !== want }] };
    },
    onClick: function (name, el, m) {
      var d = parseInt(el.getAttribute('data-d'), 10), a = Object.keys(sel).reduce(function (x, k) { return x + sel[k]; }, 0), cnt = sp.options.filter(function (o) { return o.d === d; })[0].count;
      if (name === 'inc' && a < want && (sel[d] || 0) < cnt) { sel[d] = (sel[d] || 0) + 1; }
      if (name === 'dec' && sel[d] > 0) { sel[d]--; }
      m.update();
    },
    onButton: function () { var ds = []; Object.keys(sel).forEach(function (k) { for (var i = 0; i < sel[k]; i++) { ds.push(parseInt(k, 10)); } }); closeModal(); done(ds); }
  });
}

// ---- hero action dialogs
function validAction(a) {
  try { var c = JSON.parse(JSON.stringify(G())); E.applyAction(c, a); return true; } catch (e) { return false; }
}
function doGather() {
  var g = G(), hi = g.turn.hero, gp = E.gatherPlan(g, hi, null);
  if (!gp.options.pick && !gp.options.extra) { actionCall({ type: 'gather' }); return; }
  var ch = { pick: gp.pick === null ? null : RES[gp.pick], extra: gp.extra === null ? null : RES[gp.extra] };
  openModal({
    title: t('gather.title', { d: esc(dName(g.heroes[hi].loc)) }),
    render: function () {
      var h = '';
      if (gp.options.pick) { h += '<p><b>' + t('gather.pick') + '</b></p><div class="pickrow">' + gp.options.pick.map(function (r) { return '<button class="btn' + (ch.pick === RES[r] ? ' pri' : '') + '" data-m="pick" data-r="' + RES[r] + '">' + resChip(RES[r]) + ' ' + esc(nm('res', RES[r])) + '</button>'; }).join('') + '</div>'; }
      if (gp.options.extra) { h += '<p><b>' + t('gather.extra') + '</b></p><div class="pickrow">' + RES.map(function (r) { return '<button class="btn' + (ch.extra === r ? ' pri' : '') + '" data-m="extra" data-r="' + r + '">' + resChip(r) + ' ' + esc(nm('res', r)) + '</button>'; }).join('') + '</div>'; }
      return { html: h, buttons: [{ id: 'ok', label: t('btn.ok'), cls: 'pri' }, { id: 'cancel', label: t('btn.cancel') }] };
    },
    onClick: function (name, el, m) { ch[name] = el.getAttribute('data-r'); m.update(); },
    onButton: function (id) { closeModal(); if (id === 'ok') { var a = { type: 'gather' }; if (ch.pick) { a.pick = ch.pick; } if (ch.extra) { a.extra = ch.extra; } actionCall(a); } }
  });
}
function doRelieve() {
  var g = G(), hi = g.turn.hero, h = g.heroes[hi], x = g.d[h.loc];
  var present = 0; for (var s = 0; s < 5; s++) { if (x.need[s] > 0) { present++; } }
  var def = E.actionSpec(g, { type: 'relieve' }).defaults;
  if (present <= 1 && g.fx.rbonus[h.loc] === 0) { actionCall({ type: 'relieve', colors: def }); return; }
  var sel = def.slice();
  var helpTxt = h.id === 'SUR' ? t('rel.help.sur') : (h.sys >= 0 ? t('rel.help.own', { s: nm('sys', SYS[h.sys]) }) : t('rel.help.any')) + (g.fx.rbonus[h.loc] ? ' ' + t('rel.help.bonus') : '');
  openModal({
    title: t('rel.title', { d: esc(dName(h.loc)) }),
    render: function () {
      var rows = SYS.map(function (sy, si) {
        if (!x.need[si]) { return ''; }
        var c = sel.filter(function (q) { return q === sy; }).length;
        return '<div class="alloc"><span class="al-c">' + needTok(sy) + ' <b>' + esc(nm('sys', sy)) + '</b> (' + x.need[si] + ')<button class="btn sm" data-m="dec" data-s="' + sy + '">−</button><b>' + c + '</b><button class="btn sm" data-m="inc" data-s="' + sy + '">+</button></span></div>';
      }).join('');
      var ok = sel.length > 0 && validAction({ type: 'relieve', colors: sel });
      return { html: '<p class="note">' + helpTxt + '</p>' + rows + (!ok && sel.length ? '<p class="warn">' + t('rel.invalid') + '</p>' : ''), buttons: [{ id: 'ok', label: t('btn.ok'), cls: 'pri', disabled: !ok }, { id: 'cancel', label: t('btn.cancel') }] };
    },
    onClick: function (name, el, m) {
      var sy = el.getAttribute('data-s');
      if (name === 'inc' && sel.filter(function (q) { return q === sy; }).length < x.need[E.SI[sy]]) { sel.push(sy); }
      if (name === 'dec') { var k = sel.lastIndexOf(sy); if (k >= 0) { sel.splice(k, 1); } }
      m.update();
    },
    onButton: function (id) { closeModal(); if (id === 'ok') { actionCall({ type: 'relieve', colors: sel.slice() }); } }
  });
}
function doQuickFix(color) {
  var g = G(), hi = g.turn.hero, h = g.heroes[hi], n = g.d[h.loc].need[E.SI[color]];
  var spec = E.actionSpec(g, { type: 'quickFix', color: color }), pay = spec.defaults.pay, noEcho = g.echoSupply[color].length === 0;
  openModal({
    title: t('qf.title', { s: esc(nm('sys', color)), d: esc(dName(h.loc)) }), cls: 'warnm',
    render: function () {
      return { html: '<p>' + t('qf.body', { s: esc(nm('sys', color)), n: n }) + '</p>' + (noEcho ? '<p class="warn">' + t('qf.noecho', { s: esc(nm('sys', color)) }) + '</p>' : '<p class="note">' + g.echoSupply[color].length + ' ↺ ' + esc(nm('sys', color)) + '</p>') +
        '<p><b>' + t('qf.pay') + ':</b></p><div class="pickrow">' + spec.pay.map(function (r) { return '<button class="btn' + (pay === r ? ' pri' : '') + '" data-m="pay" data-r="' + r + '">' + resChip(r, h.res[RES.indexOf(r)]) + ' ' + esc(nm('res', r)) + '</button>'; }).join('') + '</div>', buttons: [{ id: 'ok', label: t('act.qf'), cls: 'pri' }, { id: 'cancel', label: t('btn.cancel') }] };
    },
    onClick: function (name, el, m) { pay = el.getAttribute('data-r'); m.update(); },
    onButton: function (id) { closeModal(); if (id === 'ok') { actionCall({ type: 'quickFix', color: color, pay: pay }); } }
  });
}
function doInvest(pid) {
  var g = G(), hi = g.turn.hero, h = g.heroes[hi], spec = E.actionSpec(g, { type: 'invest', project: pid }), am = { M: spec.defaults.M, L: spec.defaults.L, F: spec.defaults.F };
  var p = PROJ[pid], arc = h.id === 'ARC' && p.system === 'HOU';
  openModal({
    title: t('inv.title', { p: esc(p.name) }),
    render: function () {
      var rows = RES.map(function (r, i) {
        return '<div class="alloc"><span class="al-c">' + resChip(r) + ' <b>' + esc(nm('res', r)) + '</b> <small>' + t('inv.rem') + ': ' + spec.rem[i] + ' · ' + t('inv.have') + ': ' + h.res[i] + '</small><button class="btn sm" data-m="dec" data-r="' + r + '">−</button><b>' + am[r] + '</b><button class="btn sm" data-m="inc" data-r="' + r + '">+</button></span></div>';
      }).join('');
      var ok = am.M + am.L + am.F > 0 && validAction({ type: 'invest', project: pid, amounts: am });
      return { html: (arc ? '<p class="note">' + t('inv.arc') + '</p>' : '') + rows + (ok ? '' : '<p class="warn">' + t('inv.nothing') + '</p>'), buttons: [{ id: 'ok', label: t('btn.invest'), cls: 'pri', disabled: !ok }, { id: 'cancel', label: t('btn.cancel') }] };
    },
    onClick: function (name, el, m) {
      var r = el.getAttribute('data-r'), mx = spec.max[r];
      if (name === 'inc' && am[r] < mx) { am[r]++; }
      if (name === 'dec' && am[r] > 0) { am[r]--; }
      m.update();
    },
    onButton: function (id) { closeModal(); if (id === 'ok') { actionCall({ type: 'invest', project: pid, amounts: { M: am.M, L: am.L, F: am.F } }); } }
  });
}
function doShare() {
  var g = G(), hi = g.turn.hero, h = g.heroes[hi], legal = E.listLegalActions(g).filter(function (a) { return a.type === 'share'; });
  if (!legal.length) { return; }
  var to = legal[0].to, am = { M: 0, L: 0, F: 0 };
  openModal({
    title: t('share.title'),
    render: function () {
      var rows = RES.map(function (r, i) { return '<div class="alloc"><span class="al-c">' + resChip(r) + ' <b>' + esc(nm('res', r)) + '</b> <small>/' + h.res[i] + '</small><button class="btn sm" data-m="dec" data-r="' + r + '">−</button><b>' + am[r] + '</b><button class="btn sm" data-m="inc" data-r="' + r + '">+</button></span></div>'; }).join('');
      var ok = am.M + am.L + am.F > 0;
      return { html: '<p><b>' + t('share.to') + ':</b></p><div class="pickrow">' + legal.map(function (a) { return '<button class="btn' + (to === a.to ? ' pri' : '') + '" data-m="to" data-h="' + a.to + '">' + heroDot(a.to) + ' ' + esc(heroName(a.to)) + ' <small>' + esc(dName(g.heroes[a.to].loc)) + '</small></button>'; }).join('') + '</div>' + rows +
        (g.fx.freeShare ? '<p class="note">' + t('share.free') + '</p>' : '') + (h.id === 'DIS' ? '<p class="note">' + t('share.anywhere') + '</p>' : ''), buttons: [{ id: 'ok', label: t('act.share'), cls: 'pri', disabled: !ok }, { id: 'cancel', label: t('btn.cancel') }] };
    },
    onClick: function (name, el, m) {
      if (name === 'to') { to = parseInt(el.getAttribute('data-h'), 10); }
      else { var r = el.getAttribute('data-r'); if (name === 'inc' && am[r] < h.res[RES.indexOf(r)]) { am[r]++; } if (name === 'dec' && am[r] > 0) { am[r]--; } }
      m.update();
    },
    onButton: function (id) { closeModal(); if (id === 'ok') { actionCall({ type: 'share', to: to, amounts: { M: am.M, L: am.L, F: am.F } }); } }
  });
}

// ============================================================== night and end screens
function showNightReport(events, week, nextFn) {
  var items = [];
  events.forEach(function (e) {
    if (e.k === 'night_start' || e.k === 'week_start' || e.k === 'dilemma_draw' || e.k === 'setup' || e.k === 'choices') { return; }
    var f = fmtEvent(e);
    if (f && e.k !== 'dilemma_choice') { items.push('<li class="' + f.cls + '">' + f.html + '</li>'); }
  });
  var g = G(), over = g.phase === 'over';
  openModal({
    title: t('night.report', { w: week }), cls: 'night',
    render: function () { return { html: '<ol class="steps">' + (items.length ? items.join('') : '<li class="minor">' + t('night.nothing') + '</li>') + '</ol>', buttons: [{ id: 'ok', label: over ? t('night.final') : t('night.next'), cls: 'pri' }] }; },
    onButton: function () { closeModal(); nextFn(); }
  });
}
function chronicle() {
  var g = G(), res = g.result;
  return {
    buildings: g.done.map(function (pid) { return { project: pid, name: PROJ[pid].name, district: PROJ[pid].district }; }),
    ruins: g.d.map(function (x, i) { return x.lost ? W.ids[i] : null; }).filter(Boolean),
    echoesLeftInDeck: g.deck.filter(function (c) { return c.charAt(0) === 'X'; }),
    dilemmaChoices: g.dilemmaChoices.map(function (p) { return { id: p[0], title: DIL[p[0]].title, option: p[1], label: DIL[p[0]][p[1]].label }; }),
    stars: res ? res.stars : 0
  };
}
function showEnd() {
  var g = G(), res = g.result, ch = chronicle();
  if (!res) { return; }
  var stars = '';
  for (var i = 1; i <= 3; i++) { stars += '<span class="star' + (i <= res.stars ? ' on' : '') + '">' + svg('star') + '</span>'; }
  var why = '';
  if (!res.win) {
    why = res.cause === 'hope' ? t('end.cause.hope') : (res.cause === 'exodus' ? t('end.cause.exodus') : t('end.cause.systems'));
    if (res.cause === 'systems') {
      if (res.reasons.indexOf('hope') >= 0) { why += ' ' + t('end.need.hope', { h: res.hope, m: g.P.win_min_hope }); }
      if (res.reasons.indexOf('systems') >= 0) { why += ' ' + t('end.need.sys', { a: res.n3, b: g.P.win_systems_at_3 }); }
    }
  }
  var starLine = function (n, on, txt) { return '<li class="' + (on ? 'on' : 'off') + '">' + svg('star') + txt + '</li>'; };
  var mins = Math.max(1, Math.round(((UI.finishedAt || Date.now()) - g.createdAt) / 60000));
  var list = function (arr, fn) { return arr.length ? arr.map(fn).join('') : '<li class="none">' + t('end.none') + '</li>'; };
  openModal({
    title: res.win ? t('end.win') : t('end.lose'), cls: 'end ' + (res.win ? 'win' : 'lose'), dismiss: true,
    render: function () {
      return { html: '<div class="stars">' + stars + '</div>' + (why ? '<p class="why">' + why + '</p>' : '') +
        '<ul class="starl">' + starLine(1, res.win, t('end.star1')) + starLine(2, res.win && res.n3 >= g.P.stars_systems, t('end.star2')) + starLine(3, res.win && res.echoLeft === 0, t('end.star3')) + '</ul>' +
        '<div class="chron"><h4>' + t('end.chronicle') + '</h4><div class="cgrid">' +
        '<div><h5>' + t('end.final') + '</h5><ul><li>' + t('hope') + ': ' + res.hope + '</li><li>' + t('exodus') + ': ' + res.exodus + '</li><li>' + SYS.map(function (s, i) { return nm('sys', s) + ' ' + res.cap[i]; }).join(', ') + '</li><li>' + t('end.time', { m: mins }) + '</li></ul></div>' +
        '<div><h5>' + t('end.buildings') + '</h5><ul>' + list(ch.buildings, function (b) { return '<li>' + esc(b.name) + ' <small>' + esc(dNameId(b.district)) + '</small></li>'; }) + '</ul></div>' +
        '<div><h5>' + t('end.ruins') + '</h5><ul>' + list(ch.ruins, function (r) { return '<li>' + esc(dNameId(r)) + '</li>'; }) + '</ul></div>' +
        '<div><h5>' + t('end.debt') + '</h5><ul>' + list(ch.echoesLeftInDeck, function (x) { return '<li>' + esc(ECHO[x].name) + ' <small>' + esc(nm('sys', ECHO[x].system)) + '</small></li>'; }) + '</ul></div>' +
        '<div class="wide"><h5>' + t('end.dilemmas') + '</h5><ul>' + list(ch.dilemmaChoices, function (c) { return '<li>' + esc(c.title) + ': <b>' + c.option + '</b> ' + esc(c.label) + '</li>'; }) + '</ul></div></div></div>',
        buttons: [{ id: 'save', label: t('end.protocol') }, { id: 'again', label: t('btn.again'), cls: 'pri' }, { id: 'setup', label: t('btn.setup') }, { id: 'close', label: t('btn.close') }] };
    },
    onButton: function (id) {
      if (id === 'save') { saveProtocol(); }
      else if (id === 'again') { closeModal(); UI.setup.seed = ''; startGame(); }
      else if (id === 'setup') { closeModal(); UI.screen = 'setup'; render(); }
      else { closeModal(); }
    }
  });
}
function showHowTo() {
  openModal({
    title: t('howto.title'), cls: 'howto', dismiss: true,
    render: function () {
      var items = [1, 2, 3, 4, 5, 6, 7].map(function (i) { return '<li>' + esc(t('howto.' + i)) + '</li>'; }).join('');
      var terms = ['need', 'hope', 'exodus', 'capacity', 'resolve', 'echo', 'breaking', 'ruins', 'chair'].map(function (k) { return '<li><b>' + k + '</b>: ' + esc(gl(k)) + '</li>'; }).join('');
      return { html: '<ol class="how">' + items + '</ol><details><summary>' + (li() ? 'Терміни' : 'Terms') + '</summary><ul class="how terms">' + terms + '</ul></details>', buttons: [{ id: 'ok', label: t('btn.close'), cls: 'pri' }] };
    },
    onButton: function () { closeModal(); }
  });
}

// ============================================================== protocol, copy, download
function protocol() {
  var g = G();
  return {
    version: 1, game: 'Rebuilders: Port Aster', scenario: 1, cardsVersion: g.cardsVersion, engineVersion: E.version,
    seed: g.seed, heroes: g.heroIds.slice(), players: UI.players, language: UI.lang,
    startedAt: new Date(g.createdAt).toISOString(), finishedAt: UI.finishedAt ? new Date(UI.finishedAt).toISOString() : null,
    durationSec: Math.round(((UI.finishedAt || Date.now()) - g.createdAt) / 1000),
    finished: g.phase === 'over', result: g.result, chronicle: g.result ? chronicle() : null,
    decisions: g.log.filter(function (e) { return e.dec || e.rnd; }),
    weeklySnapshots: g.weekly
  };
}
function saveProtocol() {
  try {
    var blob = new Blob([JSON.stringify(protocol(), null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'rebuilders-' + G().seed + '-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast(t('toast.saved'));
  } catch (e) { toast(String(e.message || e)); }
}
function copyText(txt) {
  var done = function () { toast(t('toast.copied') + ': ' + txt); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done, function () { legacyCopy(txt); done(); }); return; } } catch (e) { /* fall through */ }
  legacyCopy(txt); done();
}
function legacyCopy(txt) {
  var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } catch (e) { /* ignore */ } ta.remove();
}
function shareLink() { return location.href.split('?')[0] + '?seed=' + encodeURIComponent(G().seed) + '&heroes=' + G().heroIds.join(',') + (UI.players === 1 ? '&players=1' : '') + '&lang=' + UI.lang; }

// ============================================================== click handling
function syncSeed() { var inp = document.getElementById('seed'); if (inp && UI.setup) { UI.setup.seed = inp.value; } }
var ACTIONS = {
  lang: function (el) { syncSeed(); UI.lang = el.getAttribute('data-l'); try { localStorage.setItem('rebuilders.lang', UI.lang); } catch (e) { /* ignore */ } render(); if (UI.modal) { reopenModal(); } },
  howto: function () { showHowTo(); },
  players: function (el) { UI.setup.players = parseInt(el.getAttribute('data-n'), 10); var inp = document.getElementById('seed'); if (inp) { UI.setup.seed = inp.value; } fixTeam(); render(); },
  'pick-hero': function (el) {
    var s = UI.setup, id = el.getAttribute('data-h'), n = heroCount(), k = s.heroes.indexOf(id), inp = document.getElementById('seed'); if (inp) { s.seed = inp.value; }
    if (k >= 0) { s.heroes.splice(k, 1); } else { if (s.heroes.length >= n) { s.heroes.shift(); } s.heroes.push(id); }
    render();
  },
  'team-default': function () { syncSeed(); UI.setup.heroes = DEFAULT_TEAMS[heroCount()].slice(); render(); },
  'team-random': function () { syncSeed(); var ids = C.roles.map(function (r) { return r.id; }).sort(function () { return Math.random() - 0.5; }); UI.setup.heroes = ids.slice(0, heroCount()); render(); },
  'seed-random': function () { UI.setup.seed = newSeed(); render(); },
  start: function () { startGame(); },
  save: function () { saveProtocol(); },
  copyseed: function () { copyText(G().seed); },
  copylink: function () { copyText(shareLink()); },
  'new': function () {
    openModal({ title: t('btn.new'), render: function () { return { html: '<p>' + t('confirm.new') + '</p>', buttons: [{ id: 'ok', label: t('btn.ok'), cls: 'pri' }, { id: 'cancel', label: t('btn.cancel') }] }; }, onButton: function (id) { closeModal(); if (id === 'ok') { UI.screen = 'setup'; UI.setup.seed = ''; render(); } } });
  },
  'dil-show': function () { showDilemma(); },
  'end-show': function () { showEnd(); },
  tile: function (el) {
    var g = G(); if (UI.screen !== 'game' || g.phase !== 'actions' || UI.mode !== 'move') { return; }
    var d = parseInt(el.getAttribute('data-d'), 10);
    if (E.moveTargets(g, g.turn.hero).indexOf(d) < 0) { return; }
    UI.mode = null; actionCall({ type: 'move', to: W.ids[d] });
  },
  'mode-move': function () { UI.mode = UI.mode === 'move' ? null : 'move'; render(); },
  'do-gather': function () { UI.mode = null; doGather(); },
  'do-relieve': function () { UI.mode = null; doRelieve(); },
  'do-qf': function (el) { UI.mode = null; doQuickFix(el.getAttribute('data-c')); },
  'do-share': function () { UI.mode = null; doShare(); },
  'do-rally': function () { actionCall({ type: 'rally' }); },
  'do-broadcast': function () { actionCall({ type: 'broadcast' }); },
  invest: function (el) { UI.mode = null; doInvest(el.getAttribute('data-p')); },
  'end-turn': function () { UI.undo = []; UI.mode = null; call(function () { return E.endHeroTurn(G()); }); },
  undo: function () { if (UI.undo.length) { UI.G = JSON.parse(UI.undo.pop()); UI.mode = null; render(); } },
  restart: function () { if (UI.undo.length) { UI.G = JSON.parse(UI.undo[0]); UI.undo = []; UI.mode = null; render(); } },
  'crisis-reveal': function () { call(function () { return E.revealCrisis(G()); }); },
  ilse: function (el) { UI.crisisChoice.useIlse = el.checked; render(); },
  'echo-d': function (el) { UI.crisisChoice.echoDistrict = parseInt(el.getAttribute('data-d'), 10); UI.crisisChoice.echoNeighbor = null; render(); },
  'echo-n': function (el) { UI.crisisChoice.echoNeighbor = parseInt(el.getAttribute('data-d'), 10); render(); },
  'crisis-resolve': function () {
    var g = G(), cur = g.crisis.current, ch = UI.crisisChoice, c = {};
    if (cur.kind === 'crisis') { if (cur.ilsePossible) { c.useIlse = ch.useIlse !== false; } }
    else { if (ch.echoDistrict !== null) { c.echoDistrict = ch.echoDistrict; } if (ch.echoNeighbor !== null) { c.echoNeighbor = ch.echoNeighbor; } }
    call(function () { return E.resolveCrisis(G(), c); });
  },
  rad: function (el) { UI.nightRad = el.checked; },
  'inc-hero': function (el) { var i = el.getAttribute('data-i'); UI.nightIncome[i] = UI.nightIncome[i] || {}; UI.nightIncome[i].hero = parseInt(el.value, 10); },
  'inc-res': function (el) { var i = el.getAttribute('data-i'); UI.nightIncome[i] = UI.nightIncome[i] || {}; UI.nightIncome[i].res = el.value; },
  'night-go': function () {
    var g = G(), sp = E.nightChoiceSpec(g), week = g.week, inc = sp.income.map(function (q, i) { var c = UI.nightIncome[i] || {}; return { hero: c.hero !== undefined ? c.hero : q.defaultHero, res: c.res || q.defaultRes }; });
    var n0 = g.log.length;
    var r = call(function () { return E.night(G(), { radCancel: UI.nightRad !== false, income: inc }); }, { quiet: true });
    if (!r) { return; }
    UI.undo = []; UI.nightIncome = {}; UI.nightRad = true;
    var evs = G().log.slice(n0);
    noteFlash(evs);
    render();
    showNightReport(evs, week, function () { after(); });
  }
};
document.addEventListener('click', function (ev) {
  if (UI.modal && ev.target.closest('#modal-root')) { return; }
  var el = ev.target.closest('[data-a]'); if (!el || el.disabled) { return; }
  if (el.tagName === 'SELECT' || el.tagName === 'INPUT') { return; }   // form controls are handled by the change listener
  var f = ACTIONS[el.getAttribute('data-a')];
  if (f) { f(el, ev); }
});
document.addEventListener('change', function (ev) {
  var el = ev.target.closest && ev.target.closest('[data-a]');
  if (!el) { return; }
  var a = el.getAttribute('data-a');
  if (el.tagName === 'SELECT' || el.type === 'checkbox') { if (ACTIONS[a] && (a === 'inc-hero' || a === 'inc-res' || a === 'rad' || a === 'ilse')) { ACTIONS[a](el, ev); } }
});
function reopenModal() { var m = UI.modal; if (m && m.update) { m.update(); } }

// ============================================================== autoplay (testing aid) and selfcheck
var autoSeed = 1;
function arnd() { autoSeed = (autoSeed * 1664525 + 1013904223) >>> 0; return autoSeed / 4294967296; }
function autoStep() {
  var g = G();
  if (g.phase === 'dilemma') { E.resolveDilemma(g, arnd() < 0.5 ? 'A' : 'B'); }
  else if (g.phase === 'crises') { E.revealCrisis(g); if (g.phase === 'crises') { E.resolveCrisis(g); } }
  else if (g.phase === 'actions') {
    var acts = E.listLegalActions(g), w = { relieve: 6, gather: 3, invest: 4, quickFix: 1, move: 1.5, share: 0.1, rally: 1, broadcast: 1, endTurn: 0.4 }, tw = 0, i;
    acts.forEach(function (x) { tw += w[x.type]; });
    var roll = arnd() * tw, a = acts[acts.length - 1];
    for (i = 0; i < acts.length; i++) { roll -= w[acts[i].type]; if (roll <= 0) { a = acts[i]; break; } }
    if (g.turn.actionsLeft === 0) { a = { type: 'endTurn' }; }
    E.applyAction(g, a);
  } else if (g.phase === 'night') { E.night(g); }
}
function autoplay(spec) {
  var g = G(), n = 0, m = /^w(\d)([dcan]?)$/.exec(spec), limit = 5000, ph = { d: 'dilemma', c: 'crises', a: 'actions', n: 'night' };
  autoSeed = E.hashSeed(g.seed + 'auto');
  var stop = function () {
    if (g.phase === 'over') { return true; }
    if (m) { return g.week === parseInt(m[1], 10) && g.phase === (m[2] ? ph[m[2]] : 'dilemma'); }
    if (spec === 'end') { return false; }
    return n >= parseInt(spec, 10);
  };
  while (!stop() && limit-- > 0) { autoStep(); n++; }
  UI.undo = [];
  if (G().phase === 'over') { UI.finishedAt = Date.now(); }
}
function selfcheck() {
  var errs = PAGE_ERRORS.slice(), log = [];
  var fail = function (m) { errs.push(m); };
  try {
    // dictionaries
    Object.keys(P).forEach(function (k) { if (!P[k][0] || !P[k][1]) { fail('i18n missing text: ' + k); } });
    var used = (document.documentElement.innerHTML.match(/\{\w+\}/g) || []).length; void used;
    // play two games (one per language), rendering after every decision and opening every dialog on the way
    ['en', 'ua'].forEach(function (lang, gi) {
      UI.lang = lang; UI.quiet = true;
      var heroes = gi ? ['SUR', 'RAD', 'ARC'] : ['ENG', 'SUR', 'ARC', 'DIS', 'PRI'];
      UI.setup = { players: heroes.length, heroes: heroes, seed: 'selfcheck-' + gi };
      UI.G = E.newGame({ heroes: heroes, seed: 'selfcheck-' + gi, cards: C, rules: { start_hope: 25, max_hope: 40, exodus_limit: 99 } });
      UI.screen = 'game'; UI.players = heroes.length; autoSeed = 7 + gi;
      var steps = 0, seen = {};
      while (G().phase !== 'over' && steps++ < 2500) {
        var g = G();
        seen[g.phase] = 1;
        if (g.phase === 'crises' && g.crisis && !g.crisis.current) { E.revealCrisis(g); resetCrisisChoice(); }
        if (steps < 300 || steps % 9 === 0 || g.phase === 'night') { render(); }
        if (g.phase === 'dilemma') { showDilemma(); chooseDialogs(g); closeModal(); }
        if (g.phase === 'actions') { exerciseDialogs(g); }
        if (steps % 40 === 0) { showHowTo(); closeModal(); }
        if (g.phase === 'crises' && g.crisis && g.crisis.current) { ensureCrisisChoice(); }
        autoStep();
      }
      render(); showEnd(); closeModal();
      log.push(lang + ': ' + steps + ' steps, ended week ' + G().week + (G().result ? ' win=' + G().result.win + ' stars=' + G().result.stars : '') + ' phases ' + Object.keys(seen).join('/'));
      if (!G().result) { fail('selfcheck game did not finish'); }
    });
    // night panel with income buildings and Sol; protocol shape; same seed = same decks
    UI.lang = 'en';
    UI.G = E.newGame({ heroes: ['RAD', 'ENG', 'ARC'], seed: 'selfcheck-night', cards: C }); UI.screen = 'game';
    E.resolveDilemma(UI.G, 'B'); E.drawCrises(UI.G);
    while (UI.G.phase === 'actions' && UI.G.turn) { E.endHeroTurn(UI.G); }
    UI.G.fx.income.push(['any', 1], ['L', 1]);
    render();
    if (!document.querySelector('[data-a="inc-hero"]') || !document.querySelector('[data-a="rad"]') || !document.querySelector('[data-a="inc-res"]')) { fail('night panel is missing income/Sol controls'); }
    var before = UI.G.heroes.map(function (h) { return h.res.join(''); }).join(',');
    clickSel('[data-a="night-go"]');
    if (UI.G.heroes.map(function (h) { return h.res.join(''); }).join(',') === before) { fail('night income was not applied'); }
    closeModal();
    var pr = protocol();
    ['version', 'cardsVersion', 'seed', 'heroes', 'players', 'decisions', 'weeklySnapshots', 'result', 'durationSec'].forEach(function (k) { if (!(k in pr)) { fail('protocol lacks ' + k); } });
    if (!pr.decisions.length || !pr.weeklySnapshots.length) { fail('protocol is empty'); }
    var a = E.newGame({ heroes: ['ENG', 'SUR'], seed: 'same-seed', cards: C }), b = E.newGame({ heroes: ['ENG', 'SUR'], seed: 'same-seed', cards: C }), c2 = E.newGame({ heroes: ['ENG', 'SUR'], seed: 'other', cards: C });
    if (JSON.stringify([a.deck, a.dilemmaDeck, a.row]) !== JSON.stringify([b.deck, b.dilemmaDeck, b.row])) { fail('same seed gave different decks'); }
    if (JSON.stringify(a.deck) === JSON.stringify(c2.deck)) { fail('different seeds gave identical decks'); }
    log.push('protocol keys ok (' + pr.decisions.length + ' decisions, ' + pr.weeklySnapshots.length + ' weekly snapshots), seed reproduces decks');
    UI.quiet = false;
  } catch (e) { fail('selfcheck exception: ' + (e && e.stack || e)); }
  UI.lang = qs.get('lang') === 'ua' || qs.get('lang') === 'uk' ? 'ua' : 'en'; UI.quiet = false; UI.screen = 'setup'; UI.G = null; closeModal();
  var out = document.getElementById('selfcheck') || document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'selfcheck' }));
  out.textContent = (errs.length ? 'SELFCHECK FAILED\n' + errs.join('\n') : 'SELFCHECK OK') + '\n' + log.join('\n');
  out.setAttribute('data-errors', String(errs.length));
  document.title = (errs.length ? 'FAILED ' : 'OK ') + document.title;
  render();
}
function chooseDialogs(g) { ['A', 'B'].forEach(function (o) { E.dilemmaChoiceSpec(g, o); }); }
function ensureCrisisChoice() { try { crisisPanelHTML(); } catch (e) { PAGE_ERRORS.push('crisis panel: ' + e.message); throw e; } }
function exerciseDialogs(g) {   // builds every hero-action dialog once (they only run in selfcheck)
  var legal = E.listLegalActions(g);
  var tryOpen = function (fn) { try { fn(); } finally { closeModal(); } };
  legal.forEach(function (a) {
    if (a.type === 'gather') { tryOpen(doGather); }
    else if (a.type === 'relieve') { tryOpen(doRelieve); }
    else if (a.type === 'quickFix') { tryOpen(function () { doQuickFix(a.color); }); }
    else if (a.type === 'invest') { tryOpen(function () { doInvest(a.project); }); }
    else if (a.type === 'share') { tryOpen(doShare); }
  });
}

// ---- testing aids: ?script=click:sel|click:sel  and  ?clickbot=1 (plays a whole game through real DOM clicks)
function clickSel(sel) {
  var el = document.querySelector(sel);
  if (!el) { PAGE_ERRORS.push('script: nothing matches ' + sel); return false; }
  if (el.disabled) { PAGE_ERRORS.push('script: disabled ' + sel); return false; }
  el.click(); return true;
}
function runScript(list) { list.split('|').forEach(function (it) { var m = /^click:(.*)$/.exec(it.trim()); if (m) { clickSel(m[1]); } else if (it.trim()) { PAGE_ERRORS.push('script: unknown step ' + it); } }); }
function clickbot() {
  var stats = { clicks: 0, modals: {}, acts: {} }, guard = 0, stuck = 0, last = '';
  var all = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)).filter(function (e) { return !e.disabled; }); };
  var pickOne = function (arr) { return arr[Math.floor(arnd() * arr.length)]; };
  autoSeed = E.hashSeed(G().seed + 'bot');
  while (guard++ < 6000 && G().phase !== 'over') {
    var g = G(), sig = g.phase + g.week + g.log.length + (UI.modal ? UI.modal.spec.title : '') + (UI.mode || '');
    stuck = sig === last ? stuck + 1 : 0; last = sig;
    var m = document.querySelector('#modal-root .modal'), el = null;
    if (m) {
      var title = m.querySelector('h2').textContent; stats.modals[title.slice(0, 18)] = (stats.modals[title.slice(0, 18)] || 0) + 1;
      var picks = all('#modal-root [data-m="pick"][data-k]');
      if (picks.length) { el = pickOne(picks); }
      else if (stuck > 25) { el = all('#modal-root [data-mb="cancel"]')[0] || all('#modal-root [data-mb]')[0]; }
      else {
        var ok = all('#modal-root [data-mb="ok"]')[0];
        var amt = all('#modal-root [data-m="inc"]'), pk = all('#modal-root [data-m="pick"],#modal-root [data-m="pay"],#modal-root [data-m="to"]');
        if (ok && (stuck < 3 || !amt.length)) { el = ok; } else if (amt.length && stuck % 2 === 0) { el = pickOne(amt); } else if (pk.length) { el = pickOne(pk); } else { el = all('#modal-root [data-mb]')[0]; }
      }
    } else if (g.phase === 'crises') { el = document.querySelector('[data-a="crisis-resolve"]'); }
    else if (g.phase === 'night') { el = document.querySelector('[data-a="night-go"]'); }
    else if (g.phase === 'actions') {
      if (UI.mode === 'move') { el = pickOne(all('.tile.movable')) || document.querySelector('[data-a="mode-move"]'); }
      else {
        var btns = all('.abar [data-a]').filter(function (b) { return /^(mode-move|do-|end-turn|undo)/.test(b.getAttribute('data-a')); }).concat(all('.proj [data-a="invest"]'));
        var w = { 'mode-move': 1, 'do-gather': 3, 'do-relieve': 5, 'do-qf': 1, 'do-share': 0.2, 'do-rally': 1, 'do-broadcast': 1, 'end-turn': 0.5, invest: 4, undo: 0.15 }, tw = 0;
        btns.forEach(function (b) { tw += w[b.getAttribute('data-a')] || 1; });
        var roll = arnd() * tw; el = btns[btns.length - 1];
        for (var i = 0; i < btns.length; i++) { roll -= (w[btns[i].getAttribute('data-a')] || 1); if (roll <= 0) { el = btns[i]; break; } }
        if (g.turn.actionsLeft < 1) { el = document.querySelector('[data-a="end-turn"]'); }
        if (guard % 61 === 0) { el = document.querySelector('[data-a="restart"]') && !document.querySelector('[data-a="restart"]').disabled ? document.querySelector('[data-a="restart"]') : el; }
      }
    }
    if (!el) { PAGE_ERRORS.push('clickbot: no element to click in phase ' + g.phase + ' modal=' + !!m); break; }
    var key = el.getAttribute('data-a') || el.getAttribute('data-mb') || el.getAttribute('data-m') || '?';
    stats.acts[key] = (stats.acts[key] || 0) + 1; stats.clicks++;
    el.click();
    if (stuck > 80) { PAGE_ERRORS.push('clickbot: stuck at ' + sig); break; }
  }
  if (G().phase !== 'over') { PAGE_ERRORS.push('clickbot: game did not finish (phase ' + G().phase + ')'); }
  return stats;
}

// ============================================================== init
function init() {
  var root = document.documentElement;
  Object.keys(C.systems).forEach(function (s) { root.style.setProperty('--c-' + s, sysColor(s)); });
  Object.keys(C.resources).forEach(function (r) { root.style.setProperty('--c-' + r, C.resources[r].color); });
  initTips();
  initSetup();
  UI.screen = 'setup';
  if (qs.get('autostart') === '1' || qs.get('autoplay') || qs.get('selfcheck') === '1' || qs.get('clickbot') === '1') { if (qs.get('selfcheck') !== '1') { startGameQuiet(); } }
  else { render(); }
  if (qs.get('selfcheck') === '1') { selfcheck(); }
  if (qs.get('script')) { runScript(qs.get('script')); }
  if (qs.get('clickbot') === '1') {
    var st = clickbot();
    var out = document.createElement('pre'); out.id = 'selfcheck';
    out.textContent = (PAGE_ERRORS.length ? 'CLICKBOT FAILED\n' + PAGE_ERRORS.join('\n') : 'CLICKBOT OK') + '\n' + JSON.stringify(st) + '\nphase=' + G().phase + ' week=' + G().week + ' result=' + JSON.stringify(G().result);
    document.body.appendChild(out);
  }
}
function startGameQuiet() {
  var s = UI.setup, seed = s.seed || newSeed(); s.seed = seed;
  UI.G = E.newGame({ heroes: s.heroes.slice(), seed: seed, cards: C, rules: testRules() });
  UI.players = s.players; UI.screen = 'game'; UI.undo = []; UI.nightIncome = {}; UI.nightRad = true; resetCrisisChoice();
  var ap = qs.get('autoplay');
  if (qs.get('preset') === 'win') { presetWin(ap === 'end' || qs.get('modal') === 'end'); }
  else if (ap) { autoplay(ap); }
  UI.quiet = false;
  after();
  if (qs.get('modal') === 'howto') { showHowTo(); }
  if (qs.get('modal') === 'end' && G().phase === 'over') { UI.seenOver = true; showEnd(); }
}
function presetWin(finish) {   // development aid for screenshots (not part of normal play): a strong position at the Night of week 8.
  // Works on its own: it starts a fresh game with a big Hope buffer so random play reaches week 8, then sets the position
  // and restores the real limits. With autoplay=end or modal=end it also plays the last Night, so the win screen shows.
  var s = UI.setup, sc = C.scenario_1;
  UI.G = E.newGame({ heroes: s.heroes.slice(), seed: s.seed, cards: C, rules: { start_hope: 30, max_hope: 40, exodus_limit: 99 } });
  autoplay('w8n');
  var g = G(); if (g.phase !== 'night') { return; }
  g.P.max_hope = sc.max_hope; g.P.start_hope = sc.start_hope; g.P.exodus_limit = sc.exodus_limit;
  g.cap = [3, 3, 3, 3, 3]; g.hope = sc.max_hope - 2; g.exodus = 1;
  g.d.forEach(function (x) { x.need = [0, 0, 0, 0, 0]; x.lost = false; });
  g.deck = g.deck.filter(function (c) { return c.charAt(0) !== 'X'; });
  if (finish) { E.night(g); UI.finishedAt = Date.now(); }
}
window.__REB = { UI: UI, E: E, render: render, autoplay: autoplay, protocol: protocol, t: t };
if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();
