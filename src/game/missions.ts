import { MissionDef, MissionObjective } from './types';

export const MISSION_CATALOG: MissionDef[] = [
  {
    id: 'mission_survival_1',
    title: 'First Night in Aetheria',
    category: 'Survival',
    chapter: 'Prologue · Green Valley',
    giver: 'Self-Reliance',
    rewardCash: 350,
    summary:
      'Prepare for the night in Green Valley: gather timber & stone, draw river water to purify, and craft or light a campfire.',
    objectives: [
      {
        id: 'obj_gather_wood',
        description: 'Gather 2x Timber Wood from fallen logs',
        completed: false,
        progress: 0,
        target: 2,
        targetPos: { x: 4, z: 24 },
      },
      {
        id: 'obj_collect_water',
        description: 'Collect River Water near Silver Creek Bridge',
        completed: false,
        progress: 0,
        target: 1,
        targetPos: { x: 16, z: 6 },
      },
      {
        id: 'obj_craft_item',
        description: 'Craft Clean Water or a Basic Axe (Crafting Menu)',
        completed: false,
      },
    ],
    dialogue: [
      'Aetheria is quiet at dawn, but the nights turn cold fast.',
      'Check the forest edge for fallen timber and purify river water before heading into town.',
    ],
  },
  {
    id: 'mission_story_1',
    title: 'Homecoming & The First Debt',
    category: 'Story',
    chapter: 'Chapter 1 · The Return',
    giver: 'Marcus Vance',
    rewardCash: 1200,
    summary:
      'Meet Marcus Vance at Green Valley Market, drive to the New Haven Outskirts checkpoint near the bank, and secure the Reed Family Ledger.',
    objectives: [
      {
        id: 'obj_talk_marcus',
        description: 'Speak with Marcus Vance at Green Valley Market',
        completed: false,
        targetPos: { x: -10, z: 16 },
      },
      {
        id: 'obj_drive_bank',
        description: 'Drive to Green Valley Regional Bank outpost',
        completed: false,
        targetPos: { x: -30, z: -64 },
      },
      {
        id: 'obj_return_homestead',
        description: 'Bring the Reed Family Ledger back to Reed Homestead',
        completed: false,
        targetPos: { x: -34, z: 14 },
      },
    ],
    dialogue: [
      'Alexander—good to see you back in Green Valley. Your father left debts with the New Haven syndicate.',
      'There’s a lockbox waiting outside Green Valley Regional Bank on the south road. Take your sedan, grab the ledger, and watch for patrol units.',
    ],
  },
  {
    id: 'mission_heist_1',
    title: 'THE FIRST JOB',
    category: 'Heist',
    chapter: 'Bank Heist · Green Valley Regional',
    giver: 'Underworld Contract',
    rewardCash: 3500,
    summary:
      'Infiltrate the Green Valley Regional Bank vault terminal, trigger the alarm, and escape the police perimeter.',
    objectives: [
      {
        id: 'obj_reach_vault',
        description: 'Access the Bank Vault Terminal at Green Valley Regional Bank',
        completed: false,
        targetPos: { x: -30, z: -68 },
      },
      {
        id: 'obj_escape_police',
        description: 'Lose your Wanted Level and return safely to Green Valley',
        completed: false,
        targetPos: { x: -34, z: 14 },
      },
    ],
    dialogue: [
      'The regional vault holds syndicate cash from New Haven.',
      'Once you crack the terminal, patrols will swarm the highway—have your car pointed north.',
    ],
  },
];

export function cloneObjectives(missionId: string): MissionObjective[] {
  const def = MISSION_CATALOG.find((m) => m.id === missionId);
  if (!def) return [];
  return def.objectives.map((o) => ({
    ...o,
    targetPos: o.targetPos ? { ...o.targetPos } : undefined,
  }));
}
