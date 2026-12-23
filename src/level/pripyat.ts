import type { LevelSource } from './format';

/**
 * Chapter one. North is up. Edit the drawing to change the level.
 *
 *   #  apartment block     H  concrete wall      F  metal fence
 *   .  asphalt             ,  grass              :  paving
 *   _  apartment floor     s  pump station       1-6 stairs going down
 *   W  radioactive sludge
 *
 *   @  player start        m  creature           a  gravity anomaly
 *   A  artefact            D  locked door        u  way down (level exit)
 *   k  medkit   b  ammo    i  iodine   p  power cell   n  note
 *   t  dead tree   c  car wreck   l  street lamp   w  burning barrel
 */
export const PRIPYAT: LevelSource = {
  name: 'Chapter I: The Dead City',
  map: [
    'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
    'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
    'HHHHHHHHHHHHu654321sssssHHHHHHHHHHHH',
    'HHHHHHHHHHHHHHHHHHHssissHHHHHHHHHHHH',
    'H,,,,,,,,,,,,,,,,,HHHDHHH,,,,,,,,,,H',
    'H,,t,,,,,,::::::::::l::::,,,,t,,,,,H',
    'H,,,,,m,,::::::::::::::::,,,,,,,,b,H',
    '###########::::::::::::::,,,,,,m,,,H',
    '#___#____k#::c::::::m::FFFFFFFFFFFFH',
    '#_n_______#::::::::::::F,,,,,,,,,,,H',
    '#___#__m__#::::::::::::F,,t,,,,,,,,H',
    '###_####_##::::::::::::F,,,,aaa,,,,H',
    '#_____#___#:::::w::::::F,,,,aAa,,,,H',
    '#_b___#___#::::::::::::F,,,,aaa,,t,H',
    '#_____#_i_#::::::::::::F,,,,,,,,,,,H',
    '###_###_###::::::::::::a,,,m,,,,,,,H',
    '#___p_____#::::::::::::F,,,,,,,,,,,H',
    '#__m_______::::::::::::F,,,t,,,,k,,H',
    '#_________#::::c:::::::FFFFFFFFFFFFH',
    '###########::::::::::::#############',
    '###########,,......,,,,#############',
    '###########,,..m...,,,,#############',
    '###########,WWWWWWWWWW,#############',
    '###########,WWWWWWWWWW,#############',
    '###########,,.WWWWWW,,,#############',
    '###########,t......l,,,#############',
    '###########,c......,,b,#############',
    '###########,,......,,,,#############',
    '###########,,.n....,,,,#############',
    '###########,,..@...,,,,#############',
    '####################################',
  ],
  radiation: [
    { col: 16.5, row: 22.6, radius: 24, rate: 7 },
    { col: 29, row: 12, radius: 13, rate: 3 },
    { col: 12, row: 2, radius: 14, rate: 7 },
  ],
  ambush: [[12, 6], [15, 15], [20, 10]],
  notes: [
    // Ordered top to bottom as they appear on the map.
    {
      title: 'School notebook, flat 12',
      text: 'Papa says the ring by the big wheel is asleep, not empty. Throw something first. '
        + 'If the air folds, count to five and run through while it is resting. '
        + 'The warm stone in the middle keeps our torch lit without a battery.',
    },
    {
      title: 'Expedition tag, wired to a post',
      text: 'Pump station door is dead. No grid, no generator. We need a source that does not run out. '
        + 'If you read this, do not stand in the green water, and do not trust a clear radio.',
    },
  ],
};
