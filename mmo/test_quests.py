import unittest
from quests import QUESTS, RANGE, init_quests, interact_quest
from server import WORLD, clear
from collections import deque


def player():
    x, z = WORLD['spawn']
    return {'x': x, 'z': z, 'y': 0}


def at_target(p, target):
    p.update(x=target['x'], z=target['z'], y=0)


class QuestChecks(unittest.TestCase):
    def test_world_targets_reachable(self):
        # Flood-fill the collision-safe 1m terrain from the real spawn.
        start = tuple(WORLD['spawn'])
        reached = {start}
        queue = deque([start])
        while queue:
            x, z = queue.popleft()
            for a, b in ((x+1, z), (x-1, z), (x, z+1), (x, z-1)):
                if (a, b) not in reached and clear(a, b):
                    reached.add((a, b))
                    queue.append((a, b))
        for quest in QUESTS:
            for step in quest['steps']:
                self.assertIn((step['x'], step['z']), reached, step)
                self.assertTrue(clear(step['x'], step['z']))

    def test_authoritative_position_order_and_ground(self):
        p = player()
        state = init_quests(p)
        target = state['target']
        self.assertGreater(abs(p['z'] - target['z']), RANGE)
        self.assertFalse(interact_quest(p, target['id'])['ok'])
        at_target(p, target)
        p['y'] = 1.0
        self.assertFalse(interact_quest(p, target['id'])['ok'])
        p['y'] = 0
        for bad in (None, {}, 2, 'contract-2:1', 'contract-1:3'):
            self.assertFalse(interact_quest(p, bad)['ok'])
        self.assertEqual(p['quests']['step'], 0)
        state = interact_quest(p, target['id'])
        self.assertTrue(state['ok'])
        self.assertEqual(state['target']['id'], 'contract-1:2')
        self.assertFalse(interact_quest(p, target['id'])['ok'])
        self.assertEqual(state['credits'], 0)
        self.assertFalse(interact_quest(p, state['target']['id'])['ok'])

    def test_all_quests_single_reward_and_independence(self):
        p, other = player(), player()
        state, other_initial = init_quests(p), init_quests(other)
        credits = xp = 0
        for i, quest in enumerate(QUESTS):
            for j, _ in enumerate(quest['steps']):
                self.assertEqual(state['target']['id'], f'contract-{i+1}:{j+1}')
                target = state['target']
                at_target(p, target)
                state = interact_quest(p, target['id'])
                self.assertTrue(state['ok'])
                if j == len(quest['steps'])-1:
                    credits += quest['credits']
                    xp += quest['xp']
                self.assertEqual((state['credits'], state['xp']), (credits, xp))
                retry = interact_quest(p, target['id'])
                self.assertFalse(retry['ok'])
                self.assertEqual((retry['credits'], retry['xp']), (credits, xp))
                self.assertEqual(init_quests(other), other_initial)
        self.assertIsNone(state['target'])
        self.assertEqual(state['completed'], 3)
        self.assertTrue(all(q['status'] == 'done' for q in state['journal']))
        self.assertEqual((credits, xp), (295, 145))


if __name__ == '__main__':
    unittest.main()
