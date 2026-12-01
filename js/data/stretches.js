// FLOW: alle Positionen für die tägliche Mobility. regions = Regionen aus dem Mobility-Check (js/data/mobility.js).
// perSide = Seite nach der Hälfte wechseln.

const S = (id, name, regions, cues, perSide = false) => ({ id, name, regions, cues, perSide });

export const STRETCHES = [
  S('prayer_squat', 'Prayer Squat', ['adduktoren', 'sprunggelenk'], ['Tiefe Hocke, Fersen sinken Richtung Boden', 'Handflächen zusammen, Ellbogen drücken die Knie sanft auseinander', 'Leicht hin und her wiegen, in der Position bewegen']),
  S('shoulder_dislocate', 'Shoulder Dislocates', ['schulter'], ['Besenstiel oder Band weit greifen', 'Mit gestreckten Armen über den Kopf nach hinten führen', 'Nicht ins Hohlkreuz ausweichen', 'Griff enger, wenn es leicht wird']),
  S('crab_reach', 'Crab Reach', ['bws', 'hueftbeuger'], ['Sitzen, Hände hinter dir, Füße flach', 'Hüfte hochdrücken', 'Einen Arm über die gegenüberliegende Schulter strecken, Blick folgt', 'Seiten im Wechsel']),
  S('elephant_walk', 'Elephant Walks', ['hamstrings'], ['Vorbeuge, Hände flach am Boden', 'Abwechselnd ein Knie strecken, das andere beugen', 'Rücken bleibt lang', 'Zu schwer? Hände auf eine Erhöhung']),
  S('vw_stretch', 'V-W Stretch', ['schulter', 'bws'], ['Bauchlage, Arme als W neben dem Kopf, leicht abgehoben', 'Langsam zu gestreckten Armen über dem Kopf (V) schieben', 'Schulterblätter bleiben aktiv', 'Zurück zum W']),
  S('roundhouse_stretch', 'Roundhouse Kick Stretch', ['hueftbeuger', 'hueftrotation'], ['Auf einem Bein stehen, andere Ferse zum Po halten', 'Standfuß ausdrehen, Knie auf Hüfthöhe anheben', 'Kurz wie in der Kick-Ausholposition halten', 'Langsam zurück, Seite wechseln'], true),
  S('hip_flexor_stretch', 'Hip Flexor Stretch', ['hueftbeuger'], ['Knie auf der Matte, Fuß hinten auf Box oder Sofa', 'Vorderes Knie 90°', 'Po anspannen, Becken nach vorn schieben', 'Hüfte bleibt gerade'], true),
  S('lateral_gorilla', 'Lateral Gorilla Walk', ['adduktoren'], ['Tief gehen, Knöchel oder Finger am Boden', 'Gewicht auf die Hände, ein Bein weit zur Seite', 'Anderes Bein nachziehen', 'Richtung wechseln']),
  S('atg_split_squat', 'ATG Split Squat', ['sprunggelenk', 'hueftbeuger'], ['Langer Ausfallschritt', 'Vorderes Knie weit über die Zehen', 'Hinteres Bein gestreckt, Hüftbeuger dehnt'], true),
  S('resting_squat', 'Resting Squat', ['sprunggelenk'], ['Tiefe Hocke, einfach ruhen', 'Gewicht über der Fußmitte', 'Bei Bedarf an etwas festhalten']),
  S('horse_stance', 'Horse Stance', ['adduktoren'], ['Breiter Stand, Zehen leicht nach außen', 'Tief sitzen, Knie über den Zehen', 'Rücken aufrecht, ruhig atmen']),
  S('cossack_flow', 'Cossack Squat Flow', ['adduktoren', 'sprunggelenk'], ['Langsam von einer Seite zur anderen schieben', 'Unten verweilen, wo es dehnt']),
  S('overhead_squat', 'Overhead Squat (Dowel)', ['schulter', 'bws', 'sprunggelenk'], ['Stab breit über dem Kopf, Arme gestreckt', 'Tief hocken, Stab bleibt über der Fußmitte', 'Langsam auf und ab']),
  S('wrist_stretch', 'Wrist Circles', [], ['Vierfüßler, Finger in verschiedene Richtungen drehen', 'Sanft Gewicht verlagern', 'Handflächen und Handrücken']),
  S('neck_stretch', 'Neck Stretch', ['nacken'], ['Ohr zur Schulter, Hand legt sanft nach', 'Kinn zur Brust, langsam rollen', 'Schultern bleiben unten']),
  S('ninety_ninety', '90/90 Hip Switches', ['hueftrotation'], ['Sitzen, beide Knie 90° zur Seite', 'Knie langsam zur anderen Seite kippen', 'Oberkörper aufrecht, ohne Hände, wenn möglich']),
  S('frog_stretch', 'Frog Stretch', ['adduktoren'], ['Vierfüßler, Knie weit auseinander, Unterschenkel parallel', 'Hüfte langsam nach hinten schieben', 'Vor und zurück wiegen, Unterarme auf dem Boden']),
  S('pigeon', 'Pigeon Stretch', ['hueftrotation'], ['Vorderes Bein quer vor dir, hinteres lang nach hinten', 'Hüfte gerade nach unten sinken lassen', 'Mit langem Rücken über das vordere Bein beugen'], true),
  S('thread_needle', 'Thread the Needle', ['bws'], ['Vierfüßler, einen Arm unter dem anderen durchschieben', 'Schulter und Schläfe sinken zur Matte', 'Dann den Arm weit zur Decke öffnen, Blick folgt'], true),
  S('open_book', 'Open Book Stretch', ['bws', 'schulter'], ['Seitlage, Knie 90° angewinkelt übereinander', 'Oberen Arm im großen Bogen nach hinten öffnen', 'Knie bleiben zusammen, ausatmen beim Öffnen'], true),
  S('ankle_rock', 'Knee-to-Wall Ankle Rocks', ['sprunggelenk'], ['Halber Kniestand, vorderer Fuß flach', 'Knie langsam weit über die Zehen schieben, Ferse bleibt unten', 'Rhythmisch vor und zurück, auch leicht nach außen'], true),
  S('neck_cars', 'Neck CARs', ['nacken'], ['Aufrecht, Schultern unten', 'Kopf in größtmöglichem Kreis, sehr langsam', 'Richtung nach der Hälfte wechseln']),
  S('pancake', 'Pancake Stretch', ['hamstrings', 'adduktoren'], ['Im Grätschsitz, Beine gestreckt', 'Becken nach vorn kippen, Rücken lang', 'Hände nach vorn laufen lassen, ausatmen und sinken']),
  S('pike_fold', 'Seated Pike Fold', ['hamstrings'], ['Langsitz, Beine geschlossen und gestreckt', 'Aus der Hüfte nach vorn beugen, nicht aus dem Rücken', 'Zehen anziehen für mehr Zug']),
  S('wall_slide', 'Wall Slides', ['schulter'], ['Rücken und Unterarme an der Wand', 'Arme langsam nach oben schieben, Kontakt halten', 'Unten Schulterblätter zusammen']),
];

export const STRETCH = Object.fromEntries(STRETCHES.map((s) => [s.id, s]));

// Der tägliche FLOW: 8 Positionen à 30 s, 2 Runden (ca. 10 min mit Umpositionieren).
export const FLOW = {
  work: 30,
  rounds: 2,
  switchSec: 10,
  base: ['prayer_squat', 'shoulder_dislocate', 'crab_reach', 'elephant_walk', 'vw_stretch',
    'roundhouse_stretch', 'hip_flexor_stretch', 'lateral_gorilla'],
  pool: ['atg_split_squat', 'resting_squat', 'horse_stance', 'cossack_flow', 'overhead_squat',
    'wrist_stretch', 'neck_stretch', 'ninety_ninety'],
  // nur als persönliche Fokus-Stretches (Mobility-Check)
  focusPool: ['frog_stretch', 'pigeon', 'thread_needle', 'open_book', 'ankle_rock', 'neck_cars', 'pancake',
    'pike_fold', 'wall_slide'],
};
