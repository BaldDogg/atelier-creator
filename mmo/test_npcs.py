import unittest
from collections import deque
from npcs import NPCS, RANGE, npc_roster, interact_npc
from quests import init_quests, interact_quest
from server import WORLD, clear


def player(name):
    n = NPCS[name]
    return {'x': n['x'], 'z': n['z'], 'y': 0}


class NPCChecks(unittest.TestCase):
    def test_roster_and_reachable_positions(self):
        roster = npc_roster()
        self.assertEqual(len(roster['npcs']), 6)
        self.assertEqual(len({n['style'] for n in roster['npcs']}), 6)
        start = tuple(WORLD['spawn'])
        reached = {start}
        todo = deque([start])
        while todo:
            x, z = todo.popleft()
            for a, b in ((x+1,z),(x-1,z),(x,z+1),(x,z-1)):
                if (a,b) not in reached and clear(a,b):
                    reached.add((a,b)); todo.append((a,b))
        for n in roster['npcs']:
            self.assertIn((n['x'], n['z']), reached)
            self.assertTrue(all(clear(n['x']+a,n['z']+b) for a in [-.5,0,.5] for b in [-.5,0,.5]))
            self.assertNotIn('choices', n)

    def test_valid_dialogue_and_invalid_choices(self):
        for ident, n in NPCS.items():
            p = player(ident)
            response = interact_npc(p, ident)
            self.assertTrue(response['ok'])
            self.assertEqual(response['message'], n['greeting'])
            for c in response['choices']:
                result = interact_npc(p, ident, c['id'])
                self.assertTrue(result['ok'])
                self.assertIsInstance(result['message'], str)
                self.assertGreater(len(result['message']), 20)
            for bad in ('nonexistent', [], {}, 14, True):
                self.assertFalse(interact_npc(p, ident, bad)['ok'])

    def test_authoritative_position_and_ground(self):
        p = player('prefect')
        p['x'] += RANGE+.01
        self.assertFalse(interact_npc(p, 'prefect')['ok'])
        p = player('prefect')
        p['y'] = 1
        self.assertFalse(interact_npc(p, 'prefect')['ok'])
        p = player('prefect')
        for bad in (None, {}, [], 'x'):
            self.assertFalse(interact_npc(p, bad)['ok'])
        p['x'] = float('nan')
        self.assertFalse(interact_npc(p, 'prefect')['ok'])

    def test_prefect_reflects_quest_progress_but_does_not_change_it(self):
        p = player('prefect')
        init = init_quests(p)
        first = interact_npc(p, 'prefect', 'quests')['message']
        self.assertIn('Пропуск в нижний улей', first)
        self.assertEqual(p['quests']['step'], 0)
        self.assertTrue(interact_quest(p, init['target']['id'])['ok'])
        second = interact_npc(p, 'prefect', 'quests')['message']
        self.assertIn('Просканируйте', second)
        self.assertEqual(p['quests']['step'], 1)
        self.assertEqual(p['quests']['credits'], 0)
        self.assertEqual(p['quests']['xp'], 0)


if __name__ == '__main__':
    unittest.main()
