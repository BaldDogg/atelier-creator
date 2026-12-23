# УЛЕЙ — онлайн-прототип 0.4
MMORPG-эксперимент на отдельной ветке mmorpg/hive форка Character Atelier Ярослава Старикова. Исходный редактор сохранён; его модель, морфы, одежда, татуировки и синтетическая голова используются в общем мире через тот же Three.js 0.188.0. Лицензии графических данных и Three.js сохранены в исходном репозитории. Модели Atelier получают процедурный скелет при входе: шаг, бег, прыжок и коленопреклонение. Это экспериментальный риг, не авторские motion-capture анимации. 
   
## Нижний улей
Три визуально различимых района: транзитный ярус, нижний рынок и мануфакториум за готическими воротами. Процедурные PBR-материалы, имперские двуглавые аквиллы, вывески и агитационные плакаты, многоярусные фасады, трубы, мосты, решётки, свет и пар. Наземные препятствия синхронизированы с сервером.

## В браузере
Сервер обслуживает и редактор /atelier/?game=1, и игру /. Создай образ, нажми «Применить образ и войти в Улей», введи позывной и код сектора. Состояние внешности хранится в sessionStorage и передаётся серверу; сервер проверяет поля по схеме, игроки видят друг друга. Для мира одежда обязательна. WASD / стрелки — движение; Shift — бег; зажать мышь на сцене и вести / Q/E — орбита камеры; колёсико — масштаб; Пробел — прыжок; K — встать на колено / подняться; Enter — чат. Встать можно и начав двигаться.
   
## Запуск локально
Python 3.10+; `pip install -r mmo/requirements.txt`; `python mmo/server.py` из корня форка. Открыть http://127.0.0.1:8766/. Две вкладки с разными именами покажут общий мир. `python mmo/test_server.py` — тесты сервера, `node mmo/make_schema.mjs` — синхронизация схемы с Atelier.
   
## Хостинг
Render Web Service, free; deploy branch mmorpg/hive, build `pip install -r mmo/requirements.txt`, start `python mmo/server.py --host 0.0.0.0 --port $PORT`. Set GAME_ACCESS_CODE as a secret environment variable (never in Git). Share the URL and access code privately. TLS handled by Render. Service sleeps on idle; not production MMO hosting. GitHub Pages and static Vercel deployments alone cannot run this server. The game retains in-memory state only; no accounts or persistence yet. Limit 12 concurrent players, not stress tested.
