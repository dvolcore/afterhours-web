'use strict';

window.arrivalScenes = (() => {
  const gold = file => `media/gold/${file}`;
  const silver = file => `media/silver/${file}`;
  const action = (label, next, set, cue) => ({ label, next, set, cue });
  const card = (title, image, copy, actions, extra) => ({ title, image, copy, actions, ...extra });
  const film = (title, image, copy, next, video, extra) => ({
    title, image, copy, next, video, mobileVideo: video.replace('media/', 'media/lite/'), ...extra,
  });
  const gf = (title, file, copy, next, extra) => film(title, gold(file + '-first.jpg'), copy, next, gold(file + '.mp4'), extra);
  const story = file => silver('story/' + file);
  const sf = (title, file, copy, next, nextLabel, extra) =>
    film(title, story(file + '-first.jpg'), copy, next, story(file + '.mp4'), { nextLabel, ...extra });
  const hallChoice = [
    action('The man who came in alone', 'g-eyes-answer', { eyes: 'alone' }),
    action('The stranger from the side door', 'g-eyes-answer', { eyes: 'stranger' }),
    action('Belladonna', 'g-eyes-answer', { eyes: 'belladonna' }),
  ];
  const phoneSend = [
    action('“Got a minute? Work thing. Sort of 😬”', 'g-thread-one', { phone: 'minute' }, 'send'),
    action('“Talk me out of something 😩”', 'g-thread-one', { phone: 'talk' }, 'send'),
  ];
  const phoneCancel = [
    action('“Soooo about drinks tonight 😬”', 'g-thread-two', { text: 'drinks' }, 'send'),
    action('“Don’t be mad at me 😬”', 'g-thread-two', { text: 'mad' }, 'send'),
  ];
  const addressCopy = 'Belladonna welcomes you to the Blind Court. The house opens once every five years. The seal on your invitation opens the last door. When the music starts, she watches where people’s eyes go.';
  const welcome = 'The Court opens once every five years. Join the evening on your own terms.';
  const door = 'The last door opens with the seal on your invitation.';
  const goldAddress = [
    [0, 9.56, 'Good evening. I’m Belladonna. Welcome to the Blind Court.'],
    [9.56, 14.44, 'Some of you spent a fortune putting your name on a building.'],
    [14.44, 20.52, 'I’m going to ask you to keep it to yourself for one night.'],
    [20.52, 28.5, 'Give someone a chance to want you before they find out what you’re worth.'],
    [28.5, 44.18, welcome, true],
    [44.19, 50.32, 'At our last ball, a man asked to attend his own funeral.'],
    [50.32, 53.44, 'We arranged it.'],
    [53.44, 58.96, 'He was a little disappointed by the turnout.'],
    [59.1, 65.71, door, true],
    [65.73, 68.4, 'Look at the seal on your invitation.'],
    [69.88, 71.35, 'That’s your key.'],
    [72.55, 77, 'For now, dance with anyone who’ll have you.'],
    [77, 80.76, 'Most people watch who dances with whom.'],
    [80.78, 83.25, 'I watch where their eyes go.'],
    [84.4, 86.88, '[Strings swell.]'],
  ];
  const silverAddress = [
    [3, 8, 'Good evening. I’m Belladonna. Welcome to the Blind Court.'],
    [8, 13, 'Some of you spent a fortune putting your name on a building.'],
    [13, 19, 'I’m going to ask you to keep it to yourself for one night.'],
    [19, 26, 'Give someone a chance to want you before they find out what you’re worth.'],
    [28, 42.9, welcome, true],
    [43, 48, 'At our last ball, a man asked to attend his own funeral.'],
    [49.4, 51, 'We arranged it.'],
    [51, 55.45, 'He was a little disappointed by the turnout.'],
    [57, 64, door, true],
    [64, 68, 'Look at the seal on your invitation.'],
    [68, 70.5, 'That’s your key.'],
    [70.5, 75.5, 'For now, dance with anyone who’ll have you.'],
    [75.5, 79, 'Most people watch who dances with whom.'],
    [79, 83.5, 'I watch where their eyes go.'],
  ];
  const silverOffice = [
    [5.54, 7.54, 'Who called in sick?'],
    [7.54, 11.54, 'How many Christmas mornings have you covered for me?'],
    [13.54, 15.54, 'You kept count?'],
    [15.54, 17.54, 'Every one.'],
    [21.54, 25.54, 'Watched you work hard and build this company right alongside me.'],
    [27.54, 29.54, 'I never got the opportunity to have a son.'],
    [31.54, 33.54, 'Or so I thought.'],
    [35.54, 39.54, 'Oh, come on. Don’t go getting all soft on me, old man.'],
    [39.54, 41.54, '[Frank laughs.]'],
    [41.54, 43.54, 'No, seriously.'],
    [43.54, 47.54, 'You’ve worked your butt off for me all these years. Never asked me for anything.'],
    [47.54, 51.54, 'Never asked for a promotion. Never asked for a raise.'],
    [51.54, 55.54, 'That’s not true. I asked you for a raise.'],
    [55.54, 57.54, 'Yeah, for Eddie.'],
    [57.54, 61.54, 'Well, the guy just had twins, Frank.'],
    [61.54, 63.54, 'I know.'],
    [65.54, 69.54, 'You’ve always taken care of me. I never needed to ask for anything.'],
    [71.54, 75.54, 'That’s why I can do this. The company’s yours.'],
    [78.54, 80.54, 'Frank.'],
    [84.54, 86.54, 'Who’s getting soft now?'],
    [86.54, 88.54, '[They laugh.]'],
    [88.54, 90.54, 'Oh, and there’s one more thing.'],
    [90.54, 94.54, 'I want you to go in my place tonight.'],
    [100.54, 102.54, 'How big a deal is this?'],
    [102.54, 104.71, 'Bigger than you think.'],
  ];

  const scenes = {
    'g-start': card('The invitation', gold('1-intro-first.jpg'), 'An invitation reaches your office on the afternoon of the ball.', [action('Begin Gold’s arrival', 'g-office')]),
    'g-office': gf('At the office', '1-intro', 'Your boss hands you the invitation and tells you to shred it. The seal catches your eye.', 'g-envelope'),
    'g-envelope': card('The invitation', gold('2-seal-first.jpg'), 'An unfamiliar seal stops your hand at the shredder.', [action('Break the seal', 'g-seal')], { tactile: true, alt: 'A hand touches the wax seal on the invitation' }),
    'g-seal': gf('The seal', '2-seal', 'The card inside invites your boss’s daughter to the Blind Court. A car will arrive at 10:30.', 'g-phone-one'),
    'g-phone-one': card('Text La Kayla', gold('lakayla.webp'), 'You need someone who knows the difference between a bad idea and a good story.', phoneSend),
    'g-thread-one': card('La Kayla', gold('lakayla.webp'), '', [action('Pocket the invitation', 'g-decide')], {
      chat: state => [
        ['You', state.phone === 'talk' ? 'Talk me out of something 😩' : 'Got a minute? Work thing. Sort of 😬'],
        ['La Kayla', 'that’s not the tone of someone who wants to talk about work'],
        ['You', 'He told me to shred an invitation. Look at the seal.'],
        ['La Kayla', 'isn’t his daughter out of town?'],
        ['La Kayla', 'if you go, go because you actually want to'],
      ],
    }),
    'g-decide': gf('The decision', '3-decides', 'You keep the invitation. Now you have to tell La Kayla what happened to your drinks plans.', 'g-phone-film'),
    'g-phone-film': gf('An hour later', '4-phone', 'You reach for your phone again.', 'g-phone-two'),
    'g-phone-two': card('Text La Kayla', gold('lakayla.webp'), 'You were supposed to be meeting her for drinks.', phoneCancel),
    'g-thread-two': card('La Kayla', gold('dress.webp'), '', [action('Get ready for the car', 'g-car')], {
      chat: state => [
        ['You', state.text === 'mad' ? 'Don’t be mad at me 😬' : 'Soooo about drinks tonight 😬'],
        ['You', 'I’m going to the thing on the invitation. The car comes at 10:30.'],
        ['La Kayla', 'that party happens once every five years and you tell me now??'],
        ['You', 'I don’t have anything to wear.'],
        ['La Kayla', 'you can borrow mine 😌'],
      ],
    }),
    'g-car': gf('The car', 'g-car', 'The driver asks you to put on a blindfold before he takes you to the estate.', 'g-castle'),
    'g-castle': gf('Beyond the windows', 'g-castle', 'The blindfold comes off. The house rises out of the dark.', 'g-reception'),
    'g-reception': gf('Reception', 'reception', 'The porter has your invitation. A man slips out of reception while you wait.', 'g-fork'),
    'g-fork': card('Who do you follow?', gold('reception-last.jpg'), 'The man glances back before the side door closes. The porter is still at the desk.', [
      action('Follow him', 'g-follow', { branch: 'follow' }),
      action('Stay at the desk', 'g-desk', { branch: 'stay' }),
    ]),
    'g-follow': gf('The side door', 'follow-1', 'You follow him outside. The rear door closes before you reach it.', 'g-bolt', { branch: 'follow' }),
    'g-bolt': card('The locked door', gold('bolt.webp'), 'The bolt holds. Someone is still on the other side.', [action('Knock on the door', 'g-knock', null, 'knock')], { branch: 'follow', tactile: true, alt: 'A bolt across the rear door' }),
    'g-knock': gf('Three knocks', 'knock', 'You knock. The door does not move. A ladder stands beneath the window.', 'g-door-choice', { branch: 'follow', captions: [[.23, .47, '[Knock.]'], [.5, .74, '[Knock.]'], [.77, 1.2, '[Knock.]']] }),
    'g-door-choice': card('A way inside', gold('door.jpg'), 'You can try the door again or climb to the window.', [
      action('Knock again', 'g-open', { door: 'knock' }, 'knock'),
      action('Climb to the window', 'g-rungs', { door: 'climb' }),
    ], { branch: 'follow' }),
    'g-rungs': card('The ladder', gold('ladder.jpg'), 'The ladder shifts under your weight. The stone above the window is slick.', [
      action('Reach for the ledge', 'g-fall'),
      action('Climb down and knock', 'g-open', { door: 'knock' }, 'knock'),
    ], { branch: 'follow' }),
    'g-fall': film('The ledge', gold('hold.jpg'), 'The ladder shifts and a shoe falls to the stones below. Your hands are still on the rung.', 'g-step-down', gold('fall.mp4'), { branch: 'follow', end: 22.16, captions: [[13, 17.5, '[A shoe strikes the stones below.]']] }),
    'g-step-down': card('Back on the ground', gold('door.jpg'), 'You climb down with sore hands. This time someone answers the door.', [action('Step inside', 'g-open', null, 'knock')], { branch: 'follow' }),
    'g-open': gf('Someone answers', 'follow-2', 'Luc opens the door and stands aside.', 'g-luc', { branch: 'follow' }),
    'g-luc': gf('Luc', 'follow-3', 'He noticed you arriving. He offers you a spare mask so you can walk in as a guest.', 'g-follow-mask', {
      branch: 'follow',
      captions: [
        [8.55, 9.55, 'Thank you.'],
        [10.85, 12.25, 'Coming in the back way?'],
        [16.15, 18.25, 'I noticed you the second you pulled up.'],
        [20.05, 22.4, 'We better make sure you look like you belong.'],
        [27.05, 29.4, 'So do you always carry a second mask?'],
        [30.05, 31.85, 'First time I’ve been glad I did.'],
      ],
    }),
    'g-follow-mask': card('The spare mask', gold('mask.webp'), '“Wear it,” Luc says. “Walk in like you belong.”', [action('Put on the mask', 'g-follow-hall', null, 'seal')], { branch: 'follow', tactile: true, alt: 'Luc’s spare mask' }),
    'g-follow-hall': gf('Into the hall', 'follow-4', 'You walk into the orchestra’s first notes.', 'g-address', { branch: 'follow' }),
    'g-desk': gf('At the desk', 'stay-1', 'The porter sets a mask out for you. The man at the side door is already gone.', 'g-desk-mask', { branch: 'stay' }),
    'g-desk-mask': card('The porter’s mask', gold('desk.jpg'), 'He waits while you try it on.', [action('Lift the mask', 'g-desk-lift', null, 'seal')], { branch: 'stay', tactile: true }),
    'g-desk-lift': gf('Behind the mask', 'stay-lift', 'You put on the porter’s mask.', 'g-desk-hall', { branch: 'stay' }),
    'g-desk-hall': gf('Into the hall', 'stay-2', 'The porter waves you through. You walk to the Great Hall on your own.', 'g-address', { branch: 'stay' }),
    'g-address': gf('Belladonna', 'address', addressCopy, 'g-eyes', { captions: goldAddress, jump: [65.75, 'Jump to the seal'] }),
    'g-eyes': card('Where do your eyes go?', gold('address-last.jpg'), '“Most people watch who dances with whom,” Belladonna says. “I watch where their eyes go.”', hallChoice),
    'g-eyes-answer': card('The floor begins to move', gold('address-last.jpg'), state => ({
      alone: 'He came in alone. When his eyes find yours, they stay.',
      stranger: 'The side door is still swinging. He is close enough now that you can feel the night air coming off him.',
      belladonna: 'She is already looking at you. She does not look away first.',
    }[state.eyes] || 'The players lift their bows.'), [action('See who crosses the floor', state => state.branch === 'follow' ? 'g-ask' : 'g-card')]),
    'g-card': card('The dance card', gold('desk-hall.jpg'), 'A guest crosses the floor. Your dance card is loose in your hand.', [
      action('Let the dance card fall', 'g-desk-cross', { card: 'dropped' }, 'seal'),
      action('Hold on to the card', 'g-desk-cross', { card: 'held' }),
    ], { branch: 'stay' }),
    'g-desk-cross': film('Across the floor', gold('desk-hall.jpg'), 'Your eyes meet Silver’s for the first time.', 'g-desk-answer', gold('desk-meet.mp4'), { branch: 'stay' }),
    'g-desk-answer': card('The first look', gold('desk-meet-last.jpg'), state => state.card === 'dropped'
      ? 'Silver picks up the card you let fall. He turns it right side up before holding it out to you.'
      : 'You keep the card in your hand. Silver stops beside you and asks, “Is this one taken?”',
      [action('Listen for the call', 'g-close')], { branch: 'stay', pending: true }),
    'g-ask': film('A dance?', gold('ask-last.jpg'), 'Luc holds out his hand.', 'g-dance-choice', gold('ask.mp4'), { branch: 'follow', nextLabel: 'Decide how to answer' }),
    'g-dance-choice': card('Your answer', gold('ask-last.jpg'), 'Luc waits for an answer.', [
      action('Take his hand', 'g-dance', { dance: 'dance' }),
      action('“Not yet. Talk to me first.”', 'g-dance-talk', { dance: 'talk' }),
      action('“Ask me like you mean it.”', 'g-dance-again', { dance: 'ask' }),
      action('Leave the floor', 'g-after-dance', { dance: 'leave' }),
    ], { music: 'ballroom' }),
    'g-dance-talk': card('Somewhere quieter', gold('ask-talk.jpg'), '“Somewhere I can hear you,” Luc says. He takes his hand back and makes room beside him.', [
      action('Talk for a moment', 'g-after-dance'),
      action('Return to the floor', 'g-dance', { dance: 'talk-dance' }),
    ], { pending: true, music: 'ballroom' }),
    'g-dance-again': card('Ask again', gold('ask-last.jpg'), 'Luc waits until you look up. “Please.”', [
      action('Take his hand', 'g-dance', { dance: 'ask-dance' }),
      action('Let this dance pass', 'g-after-dance', { dance: 'ask-leave' }),
    ], { pending: true, music: 'ballroom' }),
    'g-dance': film('Find Me', gold('dance-stop-1746.jpg'), 'You take his hand and find the rhythm. Across the room, another guest catches your eye.', 'g-after-dance', gold('dance.mp4'), {
      end: 17.458, externalScore: true, nextLabel: 'Leave the floor',
      captions: [[0, 4, '[“Find Me” begins.]'], [15.7, 17.46, '[The music falls away.]']],
    }),
    'g-after-dance': card('The turn', state => ['dance', 'talk-dance', 'ask-dance'].includes(state.dance) ? gold('dance-stop-1746.jpg') : gold('address-last.jpg'),
      state => ({
        dance: 'The last turn puts you at the edge of the floor.',
        'talk-dance': 'After you talk, you find the rhythm together.',
        'ask-dance': 'You take his hand after the second ask. The last turn puts you at the edge of the floor.',
        talk: 'You stay beside Luc and talk while the dance goes on without you.',
        leave: 'You watch the dance from the edge of the floor.',
        'ask-leave': 'You let this dance pass. Luc leaves the choice there.',
      }[state.dance] || 'The floor is starting to clear.'), [
        action('Listen for the stage manager', 'g-first-look'),
      ]),
    'g-first-look': card('The first look', gold('desk-hall.jpg'), 'At the edge of the floor, you meet Silver’s eyes. Before either of you can speak, a woman in teal intercepts him.', [
      action('Listen for the call', 'g-close'),
    ], { branch: 'follow', pending: true }),
    'g-close': card('The stage manager’s call', gold('address-last.jpg'), '“Will our two new guests please return to the entrance hall?” You know which guest she means.', [
      action('Return to the entrance hall', 'complete'),
    ], { pending: true }),

    's-start': card('The repair', story('phone-first.jpg'), 'You’re finishing a repair.', [
      action('Begin Silver’s arrival', 's-frank'),
    ]),
    's-frank': sf('The repair', 'phone', 'Your phone lights up while you work.', 's-message', 'Read Frank’s message', {
      captions: [[0, 3.9, '[Tools clink.]']],
    }),
    's-message': card('A message from Frank', story('phone-read.jpg'), '“When you finish, come down to the main office. Top floor.”', [
      action('Reply “On my way.”', 's-reply', { reply: 'coming' }, 'send'),
      action('Reply “Everything okay?”', 's-reply', { reply: 'ask' }, 'send'),
    ], { alt: 'Frank’s message on Silver’s phone' }),
    's-reply': card('Frank', story('phone-read.jpg'), '', [
      action('Head to the main office', 's-work'),
    ], {
      chatLabel: 'Text conversation with Frank',
      chat: state => [['You', state.reply === 'ask' ? 'Everything okay?' : 'On my way.']],
    }),
    's-work': sf('The main office', 'work', state => state.reply === 'ask'
      ? 'You put away your tools and head over to find out what’s wrong.'
      : 'You put away your tools and head to the top floor.', 's-office', 'Skip to Frank’s office', {
      captions: [[22.33, 24.33, 'Hey, what’s up?']],
    }),
    's-office': card('Frank’s door', story('work-last.jpg'), 'The office door is open. Frank is inside.', [
      action('Go in to see Frank', 's-office-film'),
    ]),
    's-office-film': sf('Frank', 'frank', 'There are boxes by Frank’s desk.', 's-gift', 'Skip to Frank’s invitation', {
      captions: silverOffice,
    }),
    's-gift': card('Frank’s invitation', story('frank-last.jpg'), 'Frank has just given you the company. Now he wants you to take his place for the evening.', [
      action('Look at the seal', 's-keepsake', { keepsake: 'seal' }),
      action('Think about what Frank said', 's-keepsake', { keepsake: 'words' }),
    ]),
    's-keepsake': card('The invitation', state => story(state.keepsake === 'words' ? 'frank-last.jpg' : 'gift-seal.jpg'),
      state => state.keepsake === 'words'
        ? 'He could have asked you to go with him. He asked you to go in his place.'
        : 'The stamp makes a deep impression in the red wax. You leave the seal intact.', [
        action('Keep the invitation', 's-ride', null, 'seal'),
      ]),
    's-ride': sf('The crossing', 'ride', 'The road out of town takes you to the water.', 's-estate', 'Skip to the estate', {
      captions: [[37.67, 39.67, 'You can look now.']],
    }),
    's-estate': sf('At the estate', 'estate', 'You step out of the car.', 's-entry', 'Skip inside'),
    's-entry': sf('Just inside', 'entry', 'Guests are already gathering in the entrance hall.', 's-glance', 'Skip to the entrance hall'),
    's-glance': card('A look across the hall', story('sees-teal.jpg'), 'The woman in teal catches your eye. The reception desk is a few steps away.', [
      action('Remember the woman in teal', 's-glance-detail', { attention: 'teal' }),
      action('Check you still have Frank’s invitation', 's-glance-detail', { attention: 'letter' }),
    ]),
    's-glance-detail': card('Reception', state => story(state.attention === 'letter' ? 'reception-first.jpg' : 'sees-teal.jpg'),
      state => state.attention === 'letter'
        ? 'You can still feel the envelope in your hand, wax seal unbroken.'
        : 'She looked right at you as you passed. You make a point of remembering her face.', [
        action('Go to the desk', 's-entrance'),
      ]),
    's-entrance': sf('Reception', 'reception', state => state.keepsake === 'seal'
      ? 'You have another moment to look at the red seal before you hand over the envelope.'
      : 'The porter takes guests’ invitations.', 's-mask', 'Skip to the mask'),
    's-mask': card('Your mask', story('reception-last.jpg'), 'The porter has your invitation. He offers you a mask.', [
      action('Put on the mask', 's-masked'),
    ], { tactile: true, alt: 'The porter offers Silver a silver mask' }),
    's-masked': sf('Into the hall', 'mask', 'Beyond reception, people are gathering in the Great Hall.', 's-address', 'Skip to the address'),
    's-address': sf('Belladonna', 'address', 'The crowd quiets.', 's-first-look', 'Skip to the dance floor', {
      captions: silverAddress, jump: [64, 'Jump to the seal'],
      recap: 'Belladonna tells the guests that whoever opens the last door earns a favor. She says the seal on each invitation is the key.',
    }),
    's-first-look': card('The first look', silver('hall.jpg'), 'You cross the edge of the dance floor. Gold meets your eyes. You start to speak when someone touches your sleeve.', [
      action('Turn toward the woman in teal', 's-return'),
    ], { pending: true, music: 'ballroom' }),
    's-return': card('The woman in teal', silver('teal.png'), state =>
      (state.attention === 'teal' ? 'You recognize her from the entrance hall. ' : '')
      + '“You left this at reception.” She gives you back your sealed invitation. A photograph is tucked beneath it.', [
      action('Take the sealed invitation', 's-photo', null, 'seal'),
    ], { pending: true, tactile: true, music: 'ballroom' }),
    's-photo': card('The photograph', silver('frank.png'), 'Frank is standing beside the woman in teal in the photograph. She looks past you at the guard. “Make it look like you know me.”', [
      action('Offer your arm', 's-arm', { branch: 'arm' }),
      action('Signal the guard', 's-guard', { branch: 'guard' }),
    ], { pending: true, music: 'ballroom', alt: 'An old photograph of Frank beside the woman in teal' }),
    's-arm': card('Your arm', silver('arm.png'), 'She takes your arm. While the guard watches your faces, she slips the photograph into your palm.', [
      action('Check the rope', 's-closed'),
    ], { branch: 'arm', pending: true, music: 'ballroom' }),
    's-closed': card('The rope stays closed', silver('closed.png'), 'The guard lets you pass him, then clips the rope across the corridor. You still have Frank’s photograph.', [
      action('Turn over the photograph', 's-stairs', { turned: true }, 'seal'),
    ], { branch: 'arm', pending: true, tactile: true, music: 'ballroom' }),
    's-stairs': card('The back of the photograph', silver('frank.png'), 'Written on the back: “Servants’ stairs. East library. Under the lamp.”', [
      action('Take the servants’ stairs', 's-library'),
    ], { branch: 'arm', pending: true, note: ['Servants’ stairs.', 'East library.', 'Under the lamp.'] }),
    's-guard': card('The guard', silver('guard.png'), 'The woman slips into the crowd. “Did she give you anything else?” The guard pockets the photograph.', [
      action('Check the rope', 's-open'),
    ], { branch: 'guard', pending: true, music: 'ballroom' }),
    's-open': card('The rope is open', silver('open.png'), 'The guard unclips the rope. You show him the seal, and he directs you down the east corridor.', [
      action('Take the east corridor', 's-library'),
    ], { branch: 'guard', pending: true, music: 'ballroom' }),
    's-library': card('East Library', silver('library.jpg'), state => state.branch === 'arm'
      ? 'You reach the room by the servants’ stairs. A guest book lies beneath the lamp.'
      : 'You reach the room by the east corridor. A guest book lies beneath the lamp.', [
      action('Open the guest book', 's-book', { book: true }, 'seal'),
    ], { pending: true, tactile: true }),
    's-book': card('The guest book', silver('library.jpg'), 'You open the book beneath the lamp. From the hall, the stage manager calls for the two new guests.', [
      action('Listen for the call', 's-close'),
    ], { pending: true }),
    's-close': card('The stage manager’s call', silver('library.jpg'), '“Will our two new guests please return to the entrance hall?” You remember Gold turning toward you just before the invitation was returned.', [
      action('Return to the entrance hall', 'complete'),
    ], { pending: true }),
    'neutral': card('Your arrival', gold('castle.jpg'), 'Two guests arrive with sealed invitations. Their eyes meet in the Great Hall. The stage manager calls them to the entrance hall.', [
      action('Return to the entrance hall', 'complete'),
    ]),
  };

  return { scenes };
})();
