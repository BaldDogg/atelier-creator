"""Server-authoritative, session-scoped contracts for the lower hive."""
from math import hypot, isfinite

RANGE = 2.5


def objective(action, detail, name, x, z, response, kind):
    return {'action': action, 'detail': detail, 'name': name, 'x': x, 'z': z,
            'response': response, 'kind': kind}


def at_dispatch(action, detail, response, kind):
    return objective(action, detail, 'Вокс-узел префекта', 0, 5, response, kind)


QUESTS = (
    {
        'title': 'Пропуск в нижний улей',
        'description': 'Префект требует подтверждения допуска. Сверьте печать на контрольном терминале у ворот VII.',
        'credits': 50, 'xp': 25,
        'steps': (
            at_dispatch('Принять поручение', 'Свяжитесь с префектом по вокс-узлу.',
                        'ПРЕФЕКТ: Идите к воротам VII. Нужна действительная печать допуска.', 'accept'),
            objective('Сверить печать', 'Просканируйте печать на западном терминале ворот VII.',
                      'Терминал допуска', -4, -13, 'Печать допуска сверена. Код ответа сохранён.', 'scan'),
            at_dispatch('Сдать отчёт', 'Возвращайтесь к вокс-узлу и передайте код ответа.',
                        'ПРЕФЕКТ: Допуск подтверждён. Добро пожаловать в Сектор 007.', 'turnin'),
        ),
    },
    {
        'title': 'Десятина',
        'description': 'Со складов Нижнего рынка пропала часть имперской десятины. Заберите два опечатанных груза.',
        'credits': 95, 'xp': 45,
        'steps': (
            at_dispatch('Взять наряд', 'Получите складской наряд префекта.',
                        'ПРЕФЕКТ: Проверьте торговые ячейки на западе и востоке. Не вскрывайте пломбы.', 'accept'),
            objective('Забрать провизию', 'Получите западный ящик с провизией у торговых рядов.',
                      'Ящик провизии', -7, 12, 'Груз А: провизия получена, пломба цела.', 'collect'),
            objective('Забрать фильтры', 'Получите ящик фильтров у восточных торговых рядов.',
                      'Ящик фильтров', 7, 12, 'Груз Б: фильтры получены, пломба цела.', 'collect'),
            at_dispatch('Сдать два груза', 'Передайте оба груза представителю префекта через пункт десятины.',
                        'ПРЕФЕКТ: Десятина учтена. Кредиты перечислены.', 'turnin'),
        ),
    },
    {
        'title': 'Голоса в статике',
        'description': 'Мануфакториум остался без связи после аварии. Доставьте запасной предохранитель и перезапустите линию.',
        'credits': 150, 'xp': 75,
        'steps': (
            at_dispatch('Принять приказ', 'Получите приказ на восстановление вокс-сети.',
                        'ПРЕФЕКТ: Возьмите запасной предохранитель на транзитном ярусе. Затем — в мануфакториум.', 'accept'),
            objective('Получить предохранитель', 'Заберите запасной предохранитель на транзитном ярусе.',
                      'Шкаф ЗИП', 0, 22, 'Предохранитель получен. Линия связи ещё обесточена.', 'collect'),
            objective('Заменить предохранитель', 'Замените сгоревший предохранитель в щите мануфакториума.',
                      'Силовой щит', 0, -28, 'Питание восстановлено. Проверьте прохождение сигнала.', 'repair'),
            objective('Протестировать линию', 'Отправьте контрольный сигнал с дальней станции цеха.',
                      'Вокс-ретранслятор', 0, -34, 'Станция отвечает. Контрольный сигнал принят.', 'scan'),
            at_dispatch('Доложить о ремонте', 'Вернитесь к префекту с контрольным сигналом.',
                        'ПРЕФЕКТ: Сеть работает. Сектор 007 снова в строю. Император защищает.', 'turnin'),
        ),
    },
)


def _state(p):
    return p.setdefault('quests', {'quest': 0, 'step': 0, 'credits': 0, 'xp': 0})


def _target(qi, si):
    return f'contract-{qi + 1}:{si + 1}'


def snapshot(p, message='', ok=True):
    """Only public quest information; private server state is never writable by clients."""
    s = _state(p)
    qi, si = s['quest'], s['step']
    journal = []
    for i, quest in enumerate(QUESTS):
        status = 'done' if i < qi else 'active' if i == qi else 'locked'
        steps = [{'detail': step['detail'],
                  'status': 'done' if status == 'done' or (status == 'active' and j < si)
                  else 'active' if status == 'active' and j == si else 'pending'}
                 for j, step in enumerate(quest['steps'])]
        journal.append({'title': quest['title'], 'description': quest['description'],
                        'credits': quest['credits'], 'xp': quest['xp'],
                        'status': status, 'steps': steps})
    target = None
    if qi < len(QUESTS):
        source = QUESTS[qi]['steps'][si]
        target = {key: source[key] for key in ('action', 'detail', 'name', 'x', 'z', 'kind')}
        target.update({'id': _target(qi, si), 'range': RANGE})
    return {'type': 'quest', 'ok': ok, 'message': message, 'credits': s['credits'],
            'xp': s['xp'], 'completed': qi, 'total': len(QUESTS), 'target': target,
            'journal': journal}


def init_quests(p):
    """Initialize a fresh session or return its existing quest snapshot."""
    return snapshot(p, 'Вокс-узел префекта ждёт вас.')


def interact_quest(p, target_id):
    """Validate current stage, authoritative proximity and grounded pose; reward once."""
    s = _state(p)
    qi, si = s['quest'], s['step']
    if qi >= len(QUESTS):
        return snapshot(p, 'Все поручения сектора уже выполнены.', False)
    if not isinstance(target_id, str) or target_id != _target(qi, si):
        return snapshot(p, 'Эта цель больше не актуальна. Следуйте журналу поручений.', False)
    q = QUESTS[qi]
    step = q['steps'][si]
    x, z, y = (p.get('x'), p.get('z'), p.get('y', 0.0))
    if not all(type(v) in (float, int) and isfinite(v) for v in (x, z, y)):
        return snapshot(p, 'Не удалось определить положение персонажа.', False)
    if y > .3 or hypot(x - step['x'], z - step['z']) > RANGE:
        return snapshot(p, 'Подойдите к цели вплотную и встаньте на землю.', False)
    s['step'] += 1
    message = step['response']
    if s['step'] == len(q['steps']):
        s['credits'] += q['credits']
        s['xp'] += q['xp']
        s['quest'] += 1
        s['step'] = 0
        message += f"  +{q['credits']} кр.  ·  +{q['xp']} опыта"
    return snapshot(p, message)
