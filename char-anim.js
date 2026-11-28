/**
 * Personnages Ducz/Quaternius (GLB CC0) + animations intégrées
 * Idle, Walk, Run, Death, Roll, Gun_Shoot, HitRecieve, etc.
 */
(function () {
  const MODELS = {
    player: 'models/Male/Swat.glb',
    lobby: 'models/Male/Casual_Hoodie.glb',
    botEnemy: [
      'models/Male/Punk.glb',
      'models/Female/Punk.glb',
      'models/Male/Worker.glb',
      'models/Female/Soldier.glb'
    ],
    botAlly: 'models/Female/Soldier.glb'
  };

  const CharAnim = {
    ready: false,
    loading: false,
    cache: {}, // url -> { scene, clips }
    scale: 1,

    loadAll(done) {
      if (this.ready || this.loading) {
        if (this.ready && done) done();
        return;
      }
      if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined') {
        console.warn('[CharAnim] GLTFLoader absent');
        return;
      }
      this.loading = true;
      const urls = new Set([
        MODELS.player,
        MODELS.lobby,
        MODELS.botAlly,
        ...MODELS.botEnemy
      ]);
      const loader = new THREE.GLTFLoader();
      const self = this;
      let left = urls.size;
      urls.forEach(function (url) {
        loader.load(
          url,
          function (gltf) {
            const clips = {};
            (gltf.animations || []).forEach(function (c) {
              clips[c.name] = c;
            });
            gltf.scene.traverse(function (o) {
              if (o.isMesh) {
                o.castShadow = true;
                o.receiveShadow = true;
                if (o.material) {
                  const mats = Array.isArray(o.material) ? o.material : [o.material];
                  mats.forEach(function (m) {
                    if (m) m.side = THREE.FrontSide;
                  });
                }
              }
            });
            // hauteur ~1.75 m
            const box = new THREE.Box3().setFromObject(gltf.scene);
            const size = new THREE.Vector3();
            box.getSize(size);
            let root = gltf.scene;
            if (size.y > 0.01) {
              const s = 1.75 / size.y;
              root.scale.setScalar(s);
              root.updateMatrixWorld(true);
              box.setFromObject(root);
            }
            root.position.y = -box.min.y * (root.scale.y || 1);
            // recalcul offset
            root.updateMatrixWorld(true);
            const b2 = new THREE.Box3().setFromObject(root);
            root.position.y -= b2.min.y;

            self.cache[url] = { template: root, clips: clips };
            console.log('[CharAnim] OK', url, 'anims:', Object.keys(clips).join(','));
            if (--left === 0) {
              self.ready = true;
              self.loading = false;
              try {
                if (typeof toast === 'function') toast('Persos 3D chargés');
              } catch (e) {}
              if (done) done();
            }
          },
          undefined,
          function (err) {
            console.warn('[CharAnim] fail', url, err);
            if (--left === 0) {
              self.loading = false;
              if (Object.keys(self.cache).length) {
                self.ready = true;
                if (done) done();
              }
            }
          }
        );
      });
    },

    create(url) {
      const pack = this.cache[url];
      if (!pack) return null;
      const root = pack.template.clone(true);
      // clone materials
      root.traverse(function (o) {
        if (o.isMesh && o.material) {
          o.material = Array.isArray(o.material)
            ? o.material.map(function (m) {
                return m.clone();
              })
            : o.material.clone();
        }
      });
      const mixer = new THREE.AnimationMixer(root);
      const actions = {};
      Object.keys(pack.clips).forEach(function (name) {
        const a = mixer.clipAction(pack.clips[name]);
        a.enabled = true;
        actions[name] = a;
      });
      if (actions.Idle) {
        actions.Idle.reset().play();
        actions.Idle.setLoop(THREE.LoopRepeat, Infinity);
      } else if (actions.Idle_Neutral) {
        actions.Idle_Neutral.reset().play();
      }
      return {
        root: root,
        mixer: mixer,
        actions: actions,
        current: actions.Idle ? 'Idle' : 'Idle_Neutral',
        url: url
      };
    },

    play(rig, name, opts) {
      if (!rig || !rig.actions) return;
      opts = opts || {};
      if (!rig.actions[name]) {
        if (name === 'Idle' && rig.actions.Idle_Neutral) name = 'Idle_Neutral';
        else if (name === 'Run' && rig.actions.Walk) name = 'Walk';
        else if (!rig.actions[name]) return;
      }
      if (rig.current === name && !opts.force) return;
      const fade = opts.fade != null ? opts.fade : 0.18;
      const prev = rig.actions[rig.current];
      const next = rig.actions[name];
      if (prev && prev !== next) prev.fadeOut(fade);
      if (next) {
        next.reset();
        next.setEffectiveWeight(1);
        next.fadeIn(fade);
        next.play();
        if (opts.once) {
          next.setLoop(THREE.LoopOnce, 0);
          next.clampWhenFinished = true;
        } else {
          next.setLoop(THREE.LoopRepeat, Infinity);
        }
      }
      rig.current = name;
    },

    applyState(rig, state, dt) {
      if (!rig || !rig.mixer) return;
      if (state.dead) {
        this.play(rig, 'Death', { once: true, fade: 0.12 });
      } else if (state.hit) {
        this.play(rig, 'HitRecieve', { once: true, fade: 0.1 });
      } else if (state.slide) {
        this.play(rig, 'Roll', { once: true });
      } else if (state.shoot && state.mv > 0.2) {
        this.play(rig, 'Run_Shoot');
      } else if (state.shoot) {
        this.play(rig, state.aim ? 'Idle_Gun_Pointing' : 'Gun_Shoot', { once: !state.aim });
      } else if (state.air) {
        // pas d'anim jump dédiée → Run en air léger ou Idle
        this.play(rig, state.mv > 0.15 ? 'Run' : 'Idle');
      } else if (state.st === 1 || state.st === 2) {
        // pas de crouch dans le pack → Walk lent / Idle
        this.play(rig, state.mv > 0.15 ? 'Walk' : 'Idle');
      } else if (state.mv > 0.55) {
        this.play(rig, 'Run');
      } else if (state.mv > 0.12) {
        this.play(rig, 'Walk');
      } else {
        this.play(rig, state.weaponIdle || 'Idle');
      }
      const act = rig.actions[rig.current];
      if (act && (rig.current === 'Walk' || rig.current === 'Run' || rig.current === 'Run_Shoot')) {
        act.timeScale = 0.75 + Math.min(1, state.mv || 0) * 0.6;
      } else if (act) act.timeScale = 1;
      rig.mixer.update(dt);
    }
  };

  window.CharAnim = CharAnim;

  function stripOld(pmRef) {
    if (pmRef && pmRef.parent) pmRef.parent.remove(pmRef);
  }

  function swapPlayer() {
    if (!CharAnim.ready || typeof scene === 'undefined') return;
    const rig = CharAnim.create(MODELS.player);
    if (!rig) return;
    if (typeof pm !== 'undefined' && pm) stripOld(pm);
    window.pm = rig.root;
    window._playerRig = rig;
    scene.add(rig.root);
    pm.visible = typeof CFG !== 'undefined' ? !!CFG.tp : true;
    if (pm.userData) pm.userData.k1 = null;
    try {
      if (typeof setW === 'function') setW();
    } catch (e) {}
  }

  function swapBots() {
    if (!CharAnim.ready || typeof bots === 'undefined') return;
    bots.forEach(function (b, i) {
      if (b._rig) return;
      const ally = typeof MODE !== 'undefined' && MODE && b.team === 0;
      const url = ally
        ? MODELS.botAlly
        : MODELS.botEnemy[i % MODELS.botEnemy.length];
      const rig = CharAnim.create(url);
      if (!rig) return;
      if (b.m && b.m.parent) scene.remove(b.m);
      b.m = rig.root;
      b._rig = rig;
      scene.add(b.m);
      b.m.position.set(b.x, b.y || 0, b.z);
      if (b.m.userData) b.m.userData.k1 = null;
    });
  }

  function swapLobby() {
    if (!CharAnim.ready || typeof lb === 'undefined' || !lb) return;
    try {
      const rig = CharAnim.create(MODELS.lobby);
      if (!rig) return;
      if (typeof lch !== 'undefined' && lch && lch.parent) lch.parent.remove(lch);
      window.lch = rig.root;
      window._lobbyRig = rig;
      lb.add(rig.root);
      CharAnim.play(rig, 'Idle');
    } catch (e) {
      console.warn(e);
    }
  }

  function patchAnimTick() {
    if (window.__charPatched2) return;
    window.__charPatched2 = true;
    const prev = window.animTick;
    window.animTick = function (dt) {
      if (typeof prev === 'function') prev(dt);
      if (!CharAnim.ready) return;

      if (window._lobbyRig && (!window.run || window.phase === 'menu')) {
        window._lobbyRig.mixer.update(dt);
        if (window.lch) window.lch.rotation.y += dt * 0.35;
      }

      if (window._playerRig && typeof P !== 'undefined' && P && window.pm) {
        const mv = Math.hypot(typeof jx === 'number' ? jx : 0, typeof jy === 'number' ? jy : 0);
        const air =
          typeof phase !== 'undefined' &&
          phase === 'play' &&
          typeof groundAt === 'function' &&
          P.y > groundAt(P.x, P.z, P.y) + 0.12;
        CharAnim.applyState(
          window._playerRig,
          {
            mv: mv,
            run: typeof sprinting !== 'undefined' && sprinting,
            st: typeof st !== 'undefined' ? st : 0,
            air: air,
            slide: typeof sliding !== 'undefined' && sliding,
            dead: P.hp <= 0,
            shoot: typeof fh !== 'undefined' && fh,
            aim: typeof aiming !== 'undefined' && aiming
          },
          dt
        );
        pm.position.set(P.x, P.y, P.z);
        pm.rotation.set(0, P.yaw + Math.PI, 0);
        if (pm.userData) pm.userData.k1 = null;
      }

      if (typeof bots !== 'undefined') {
        bots.forEach(function (b) {
          if (!b._rig || !b.m) return;
          const sp = b._v != null ? Math.min(1, b._v / 4.5) : 0;
          CharAnim.applyState(
            b._rig,
            {
              mv: sp,
              run: sp > 0.55,
              st: 0,
              air: false,
              slide: false,
              dead: b.hp <= 0,
              shoot: !!b.mz
            },
            dt
          );
          b.m.position.set(b.x, b.y || 0, b.z);
          // yaw bot si dispo
          if (b.yaw != null) b.m.rotation.y = b.yaw + Math.PI;
          else if (b.tg && P) {
            b.m.rotation.y = Math.atan2(P.x - b.x, P.z - b.z) + Math.PI;
          }
        });
      }
    };
  }

  function patchStart() {
    if (typeof start !== 'function' || window.__charStart2) return;
    window.__charStart2 = true;
    const s0 = start;
    window.start = function () {
      s0.apply(this, arguments);
      setTimeout(function () {
        if (CharAnim.ready) {
          swapPlayer();
          swapBots();
        }
      }, 300);
    };
  }

  function boot() {
    if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined') {
      setTimeout(boot, 250);
      return;
    }
    patchAnimTick();
    patchStart();
    CharAnim.loadAll(function () {
      swapLobby();
      if (typeof run !== 'undefined' && run) {
        swapPlayer();
        swapBots();
      }
    });
    setTimeout(patchStart, 1500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
