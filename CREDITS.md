# Lagori assets and references

The teams, kits, HUD, sound synthesis, court markings and school grounds are original to this game. The characters and match are fictional. The references informed the play and setting. No video frames, logos, voices or music from those clips are in the build.

## Rules and movement

- [India lagori game 2](https://www.youtube.com/watch?v=CifWcTKJA7A) informed the short passes, sideline crowd, uniforms and pace of the chase.
- [Maharashtra Lagori Development – 1](https://www.youtube.com/watch?v=Ne3ijOGRpVc) informed the throw line, small marked square and school courtyard.
- [Lagori rules with diagrams](https://www.youtube.com/watch?v=oq_3DNyD1IA) links to the author's [written rules and examples](https://www.pakkapatriot.com/lagori-seven-stones-game-rules-explained-with-diagrams/). The game uses the seven-a-side variant from that article. YouTube required a sign-in for playback of the diagrams video.
- The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. [Carnegie Mellon Graphics Lab](https://mocap.cs.cmu.edu/) recordings 09_01, 09_04, 111_33, 111_18 and 143_20 supply the running, throwing, gathering and passing poses. Bruce Hahne's [MotionBuilder BVH conversion](https://sites.google.com/a/cgspeed.com/cgspeed/motion-capture/cmu-bvh-conversion) was used via the [CMU mocap mirror](https://github.com/una-dinosauria/cmu-mocap/tree/master/data). The clips were sampled, mirrored where needed and retargeted with hand, foot and elbow constraints.

## Models and textures

- Faces, shoes, hands and spectator meshes use [MakeHuman](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) and [MPFB](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md) character assets under CC0. The players' clothing, body geometry, skin weights and skeleton are built for this game.
- The ground combines [Dry Mud Field 001](https://polyhaven.com/a/dry_mud_field_001), [Dirt Aerial 02](https://polyhaven.com/a/dirt_aerial_02) and [Red Dirt Mud 01](https://polyhaven.com/a/red_dirt_mud_01) from [Poly Haven](https://polyhaven.com/license). The sky is [Kloofendal 48d Partly Cloudy Puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky). The bark comes from [Tree Small 02](https://polyhaven.com/a/tree_small_02). All are CC0. The chalk, footprints, grass, falling dust, tiles, tree crowns and moving flags use procedural shapes and textures.

## Sound

The game uses excerpts of these [CC0](https://creativecommons.org/publicdomain/zero/1.0/) Freesound recordings. Stone clicks, hand impacts, scuffs, danger cues and the point melody are synthesised locally.

- [Bola de tenis caindo](https://freesound.org/people/Negraovictor/sounds/394355/) by Negraovictor
- [Running Concrete](https://freesound.org/people/LewisEmmott5/sounds/732563/) by LewisEmmott5
- [Tennis Volley and Crowd Cheer](https://freesound.org/people/muse88/sounds/490341/) by muse88
- [Estadio de atletismo](https://freesound.org/people/guanescape/sounds/640053/) by guanescape
- [Medium Crowd Clapping 5](https://freesound.org/people/jentlemen/sounds/432334/) by jentlemen
- [Rhythmic Workout Breathing](https://freesound.org/people/TSP-Talk/sounds/844843/) by TSP-Talk

## Runtime

[Three.js r160](https://threejs.org/) is distributed under MIT. The full licence is in vendor/three-LICENSE.txt. [Barlow and Barlow Condensed](https://github.com/jpt/barlow) are distributed under the SIL Open Font License 1.1 in assets/fonts/OFL.txt. The standalone HTML also embeds both licences.
