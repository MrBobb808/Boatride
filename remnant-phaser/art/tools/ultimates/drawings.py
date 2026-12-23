"""What generate.py asks for. Here: the drawing style, the four heroes and their model sheets, and shot(), which words one shot
as a sheet of consecutive film frames. Each film's own sheets are in films/<id>.py, as DRAW."""
import os
HERE = os.path.dirname(os.path.abspath(__file__)); REF = lambda h: f'{HERE}/refs/{h}.webp'
STYLE = ('Style: the finish of a top Japanese animation studio\'s theatrical feature, as drawn by a master character designer and animation director. Elegant confident line art, '
         'fine and tapered inside, heavier on the silhouette; beautifully constructed faces with sharp expressive eyes, clean bridge and jaw, individually drawn locks of hair; refined heroic proportions '
         '(eight heads tall, long legs, strong graceful hands); layered cel shading with crisp shadow shapes, a second darker shadow, soft bounce light and a bright rim light; rich but controlled colour. '
         'Not 3D, not a western comic, not chibi, no rough or muddy rendering. Original character, not from or resembling any existing series. No text, no lettering, no watermark.')
WHO = dict(
    elior='ELIOR: a striking, battle-hardened Black swordsman in his late forties with deep brown skin, swept-back spiky silver-white hair, a short well-kept silver beard along a strong jaw, silver brows, amber eyes that catch the light, one thin scar through the left brow. Sleek fitted plate: a deep royal-blue steel breastplate edged with engraved gold, layered gold-and-blue pauldrons, gold bracers, a high crimson collar and a long tattered crimson cape, a gold belt with a midnight-blue sash, fitted charcoal trousers, tall dark boots with gold greaves. One long straight sword with a gold crossguard.',
    tirzah='TIRZAH: a fierce, elegant Black woman archer in her mid twenties with deep brown skin, luminous green-gold eyes, high cheekbones, and very long black hair in one thick braid bound with gold rings, loose strands at her temples, small gold hoop earrings. Practical, fully covering armour: a teal high-necked battle tunic with gold trim and a fitted leather cuirass, a flowing teal scarf with long tails, one gold shoulder guard, gold bracers, a gold-edged split half-cape at the waist, fitted dark trousers, knee-high brown leather boots. A tall pale-gold recurve bow, a quiver, and one curved silver dagger.',
    uri='URI: an intense, charismatic Black fire-caller in his early thirties with warm brown skin, ember-orange eyes, short black hair with tight curls and a faded side, a neat short beard. A long, asymmetrical charcoal coat with a high collar over a dark fitted tunic, crimson lining, a crimson scarf whose two long tails always stream behind him, ember-bright engraved lines along the hems, a gold belt with a gold clasp, wrapped forearms with gold rings, dark trousers, dark boots. Bare hands that carry living fire.',
    barak='BARAK: a lean, lightning-fast Black fighter of about nineteen with brown skin, electric-blue eyes, wild upswept white hair with pale blue tips, a sharp confident face, a small lightning-shaped scar on his cheek. A sleeveless midnight-blue martial jacket with jagged gold trim and an open high collar over a dark fitted undershirt, white hand-wraps to the elbow, a long amber-gold sash whose ends fly behind him, fitted dark trousers, light wrapped boots. Fine blue-white electricity runs over his arms.')
ALL = {}
for h, w in WHO.items():
    ALL[f'{h}-model'] = dict(size='2048x1152', quality='high', refs=[REF(h)], prompt=f'Official character model sheet for a feature anime. Redesign the person in the reference picture: keep who they are (skin, hair, colours, kind of outfit and weapon) but draw them far more beautifully and appealingly than the reference, which is only a rough guide.\n\n{w}\n\n'
        'Layout on a plain pale grey background, everything well apart: on the left, one full-body drawing, head to boots, in a dynamic heroic stance, three-quarter view; in the middle, one full-body drawing from the side in an action pose; on the right, a large bust portrait, three-quarter view, with an intense determined look, and under it a small strip with only the eyes in extreme close-up.\n\n' + STYLE)


def shot(hero, scene, frames, refs=(), grid=(3, 3), size='3456x1568', more=''):
    """One shot as consecutive drawings on one sheet, each cell a whole frame of the film."""
    c, r = grid; n = c * r; assert len(frames) == n
    who = WHO[hero] if hero else ''
    return dict(size=size, quality='high', refs=([f'{hero}-model'] if hero else []) + list(refs), prompt=
        f'{n} consecutive frames of ONE continuous shot from a theatrical anime feature, laid out as an exact {c} columns by {r} rows grid of equal wide panels, read left to right, top row first. '
        'The panels meet edge to edge: no gutters, no borders, no frames, no numbers. Every panel is a complete, full-bleed film frame of the same scene, a fraction of a second after the one before it, so that played in order they move smoothly: '
        'the same character at the same design and scale, the same place, the same light; only the pose, the cloth, the hair, the effects and the camera advance a little each time.\n\n'
        + (f'The character is the one on the reference model sheet, drawn exactly on model: {who}\n\n' if hero else '') +
        f'THE SHOT: {scene}\n\n' + '\n'.join(f'Panel {i + 1}: {f}' for i, f in enumerate(frames)) +
        '\n\nThere is nobody else in the picture: no enemy, no second person, unless it is described above. ' + more + '\n\n' + STYLE +
        ' Backgrounds painted like a feature film\'s: deep space, atmosphere, light through air and water. Dynamic lenses, bold composition, motion drawn with smears and speed lines where it is fast.')
