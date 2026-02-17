// ======================
// Canvas Setup
// ======================
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// ======================
// Assets
// ======================
const playerImg = new Image(); playerImg.src = "assets/img/player.png";
const enemyImg = new Image(); enemyImg.src = "assets/img/enemy.png";
const explosionImg = new Image(); explosionImg.src = "assets/img/explosion.png";
const skillBulletImg = new Image(); skillBulletImg.src = "assets/img/skill_bullet.png";
const skillShieldImg = new Image(); skillShieldImg.src = "assets/img/skill_shield.png";
const shieldCircleImg = new Image(); shieldCircleImg.src = "assets/img/shield_circle.png";

// ======================
// Sound
// ======================
let shootSoundFile = "assets/sound/shoot.mp3";
let hitSoundFile = "assets/sound/hit.mp3";
let explosionSoundFile = "assets/sound/explosion.mp3";
let bgmFile = "assets/sound/bgm.mp3";

// ======================
// Game Variables
// ======================
let player = {x: canvas.width/2-20, y: canvas.height-100, width:40, height:40, hp:10};
let bullets = [], enemies = [], enemyBullets = [], explosions = [], skillDrops = [];
let score = 0;
let gameStarted = false;
let audioUnlocked = false;
let autoShootInterval = null;
let gameOver = false;

// ======================
// Skill Management
// ======================
let activeSkills = []; 
const skillDuration = 10;
const skillDropSpeed = 2;

// ======================
// BGM & Volume
// ======================
let bgm = null; 
let bgmVolume = 0.6;
let sfxVolume = 1.0;

// ======================
// Hamburger menu
// ======================
let settingsOpen = false;
const menuSize = 50;
let buttons = [
    {name:"BGM +", x:canvas.width/2-60, y:180, width:50, height:50, type:"bgm", change:0.05},
    {name:"BGM –", x:canvas.width/2+10, y:180, width:50, height:50, type:"bgm", change:-0.05},
    {name:"SFX +", x:canvas.width/2-60, y:250, width:50, height:50, type:"sfx", change:0.05},
    {name:"SFX –", x:canvas.width/2+10, y:250, width:50, height:50, type:"sfx", change:-0.05}
];

// Restart button
const restartButton = {x: canvas.width/2-100, y: canvas.height/2+40, width:200, height:60, text:"RESTART"};

// ======================
// Background stars
// ======================
let stars = [];
for(let i=0;i<100;i++){
    stars.push({x:Math.random()*canvas.width, y:Math.random()*canvas.height, size:Math.random()*2+1, speed:Math.random()*2+1});
}
function drawBackground(){
    ctx.fillStyle="black";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle="white";
    stars.forEach(s=>{
        ctx.fillRect(s.x,s.y,s.size,s.size);
        s.y+=s.speed;
        if(s.y>canvas.height){ s.y=0; s.x=Math.random()*canvas.width; }
    });
}

// ======================
// Play SFX
// ======================
function playSFX(file){
    if(audioUnlocked){
        let sfx = new Audio(file);
        sfx.volume = sfxVolume;
        sfx.play();
    }
}

// ======================
// Touch Control
// ======================
let touchX = null;
canvas.addEventListener("touchstart", e=>{
    e.preventDefault();
    const x = e.touches[0].clientX;
    const y = e.touches[0].clientY;
    touchX = x;

    // Hamburger menu
    if(x>canvas.width-menuSize-10 && x<canvas.width-10 && y>10 && y<40){
        settingsOpen = !settingsOpen;
        return;
    }

    // Setting buttons
    if(settingsOpen){
        buttons.forEach(b=>{
            if(x>b.x && x<b.x+b.width && y>b.y && y<b.y+b.height){
                if(b.type==="bgm"){
                    bgmVolume+=b.change;
                    if(bgmVolume<0) bgmVolume=0;
                    if(bgmVolume>1) bgmVolume=1;
                    if(bgm) bgm.volume=bgmVolume;
                }
                if(b.type==="sfx"){
                    sfxVolume+=b.change;
                    if(sfxVolume<0) sfxVolume=0;
                    if(sfxVolume>1) sfxVolume=1;
                }
            }
        });
        return;
    }

    // Restart jika game over
    if(gameOver){
        if(x>restartButton.x && x<restartButton.x+restartButton.width &&
           y>restartButton.y && y<restartButton.y+restartButton.height){
            restartGame();
        }
        return;
    }

    // Unlock audio
    if(!audioUnlocked){
        audioUnlocked = true;
        new Audio().play().catch(()=>{});
        bgm = new Audio(bgmFile);
        bgm.loop = true;
        bgm.volume = bgmVolume;
        bgm.play().catch(()=>{});
        new Audio(shootSoundFile).play().catch(()=>{});
        new Audio(hitSoundFile).play().catch(()=>{});
        new Audio(explosionSoundFile).play().catch(()=>{});
    }

    // Start game
    if(!gameStarted){
        gameStarted = true;
        settingsOpen = false;
        startAutoShoot();
    }
});

canvas.addEventListener("touchmove", e=>{
    if(!gameStarted || settingsOpen) return;
    const dx = e.touches[0].clientX - touchX;
    player.x+=dx;
    if(player.x<0) player.x=0;
    if(player.x+player.width>canvas.width) player.x=canvas.width-player.width;
    touchX = e.touches[0].clientX;
});

canvas.addEventListener("touchend", e=>{
    touchX=null;
});

// ======================
// Auto Shoot
// ======================
function startAutoShoot(){
    if(autoShootInterval) clearInterval(autoShootInterval);
    autoShootInterval = setInterval(()=>{
        const bulletSkill = activeSkills.find(s=>s.type==='bullet');
        if(bulletSkill){
            bullets.push({x:player.x+player.width/2-12,y:player.y,width:5,height:10,isSkill:true});
            bullets.push({x:player.x+player.width/2+7,y:player.y,width:5,height:10,isSkill:true});
        } else {
            bullets.push({x:player.x+player.width/2-2,y:player.y,width:5,height:10,isSkill:false});
        }
        playSFX(shootSoundFile);
    },300);
}

// ======================
// Enemy Spawn
// ======================
function spawnEnemy(){
    const x=Math.random()*(canvas.width-40);
    enemies.push({x:x,y:-40,width:40,height:40,dx:0,dy:1.5,shootCooldown:Math.random()*100+50});
}
setInterval(()=>{if(gameStarted) spawnEnemy();},2000);

// ======================
// Skill Drops
// ======================
function dropSkill(type, x, y){
    skillDrops.push({x:x,y:y,width:30,height:30,type:type});
}

// ======================
// Activate Skill
// ======================
function activateSkill(type){
    const existing = activeSkills.find(s=>s.type===type);
    if(existing) existing.timeLeft = skillDuration; 
    else activeSkills.push({type:type,timeLeft:skillDuration});
}

// ======================
// Ensure BGM selalu aktif
// ======================
function ensureBGM(){
    if(audioUnlocked && bgm && bgm.paused){
        bgm.currentTime=0;
        bgm.volume=bgmVolume;
        bgm.play().catch(()=>{});
    }
}

// ======================
// Restart Game
// ======================
function restartGame(){
    player = {x: canvas.width/2-20, y: canvas.height-100, width:40, height:40, hp:10};
    bullets = []; enemies = []; enemyBullets = []; explosions = []; skillDrops = []; activeSkills=[];
    score=0;
    gameOver=false;
    gameStarted=true;
    settingsOpen=false;
    if(autoShootInterval) clearInterval(autoShootInterval);
    startAutoShoot();
    if(bgm){ bgm.currentTime=0; bgm.play().catch(()=>{}); }
    gameLoop(); // pastikan loop jalan lagi
}

// ======================
// Game Loop
// ======================
function gameLoop(){
    ensureBGM();
    drawBackground();

    // Settings overlay
    if(settingsOpen){
        ctx.fillStyle="rgba(0,0,0,0.7)";
        ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.fillStyle="white";
        ctx.font="30px Arial";
        ctx.textAlign="center";
        ctx.fillText("SETTINGS",canvas.width/2,100);
        ctx.font="25px Arial";
        ctx.fillText(`BGM Volume: ${Math.round(bgmVolume*100)}%`,canvas.width/2,180);
        ctx.fillText(`SFX Volume: ${Math.round(sfxVolume*100)}%`,canvas.width/2,250);
        ctx.fillText("Tap buttons to adjust",canvas.width/2,320);
        buttons.forEach(b=>{
            ctx.fillStyle="gray";
            ctx.fillRect(b.x,b.y,b.width,b.height);
            ctx.fillStyle="white";
            ctx.font="20px Arial";
            ctx.fillText(b.name,b.x+b.width/2,b.y+b.height/2+7);
        });
        requestAnimationFrame(gameLoop);
        return;
    }

    // Start menu
    if(!gameStarted){
        ctx.fillStyle="white";
        ctx.font="40px Arial";
        ctx.textAlign="center";
        ctx.fillText("PIXEL PLANE",canvas.width/2,canvas.height/2-50);
        ctx.font="30px Arial";
        ctx.fillText("TOUCH SCREEN TO START",canvas.width/2,canvas.height/2+20);
        requestAnimationFrame(gameLoop);
        return;
    }

    // Draw player
    ctx.drawImage(playerImg,player.x,player.y,player.width,player.height);

    // Shield circle
    const shield = activeSkills.find(s=>s.type==='shield');
    if(shield){
        const circleSize = Math.max(player.width, player.height) + 50; 
        const circleX = player.x + player.width/2 - circleSize/2;
        const circleY = player.y + player.height/2 - circleSize/2;
        ctx.drawImage(shieldCircleImg, circleX, circleY, circleSize, circleSize);
    }

    // Update bullets
    bullets.forEach((b,i)=>{
        b.y-=7;
        ctx.fillStyle="yellow";
        ctx.fillRect(b.x,b.y,b.width,b.height);
        enemies.forEach((e,j)=>{
            if(b.x<e.x+e.width && b.x+b.width>e.x && b.y<e.y+e.height && b.y+b.height>e.y){
                bullets.splice(i,1);
                enemies.splice(j,1);
                explosions.push({x:e.x,y:e.y,timer:20});
                playSFX(explosionSoundFile);
                score++;
                if(Math.random()<0.1){
                    const skillType = Math.random()<0.5?'bullet':'shield';
                    dropSkill(skillType,e.x+e.width/2,e.y);
                }
            }
        });
        if(b.y<0) bullets.splice(i,1);
    });

    // Update enemies
    enemies.forEach((e)=>{
        e.y += e.dy;
        ctx.drawImage(enemyImg,e.x,e.y,e.width,e.height);
        if(e.shootCooldown<=0){
            enemyBullets.push({x:e.x+e.width/2-2,y:e.y+e.height,width:4,height:10});
            e.shootCooldown=Math.random()*100+50;
        } else e.shootCooldown--;

        if(!shield && e.x<player.x+player.width && e.x+e.width>player.x &&
           e.y<player.y+player.height && e.y+e.height>player.y){
            player.hp-=1;
            playSFX(hitSoundFile);
            e.y=canvas.height+50;
        }
    });

    // Update enemy bullets
    enemyBullets.forEach((b,i)=>{
        b.y+=3;
        ctx.fillStyle="red";
        ctx.fillRect(b.x,b.y,b.width,b.height);
        if(!shield && b.x<player.x+player.width && b.x+b.width>player.x &&
           b.y<player.y+player.height && b.y+b.height>player.y){
            player.hp-=1;
            playSFX(hitSoundFile);
            enemyBullets.splice(i,1);
        }
        if(b.y>canvas.height) enemyBullets.splice(i,1);
    });

    // Skill drops
    skillDrops.forEach((s,i)=>{
        s.y+=skillDropSpeed;
        const img = s.type==='bullet'?skillBulletImg:skillShieldImg;
        ctx.drawImage(img,s.x,s.y,s.width,s.height);
        if(s.x<player.x+player.width && s.x+s.width>player.x &&
           s.y<player.y+player.height && s.y+s.height>player.y){
            activateSkill(s.type);
            skillDrops.splice(i,1);
            playSFX(shootSoundFile);
        }
        if(s.y>canvas.height) skillDrops.splice(i,1);
    });

    // Explosions
    explosions.forEach((ex,i)=>{
        ctx.drawImage(explosionImg,ex.x,ex.y,40,40);
        ex.timer--;
        if(ex.timer<=0) explosions.splice(i,1);
    });

    // Update skill timers
    activeSkills.forEach((s,i)=>{
        s.timeLeft -= 1/60;
        if(s.timeLeft<=0) activeSkills.splice(i,1);
    });

    // HP bar
    const hpWidth=20,hpHeight=200,hpX=10,hpY=canvas.height-hpHeight-10;
    ctx.strokeStyle="white"; ctx.lineWidth=2; ctx.strokeRect(hpX,hpY,hpWidth,hpHeight);
    ctx.fillStyle="red"; 
    ctx.fillRect(hpX,hpY+(hpHeight-(player.hp/10)*hpHeight),hpWidth,(player.hp/10)*hpHeight);

    // Active Skills
    activeSkills.forEach((s,index)=>{
        const icon = s.type==='bullet'?skillBulletImg:skillShieldImg;
        const iconSize=40;
        const drawX = hpX+hpWidth+10;
        const drawY = hpY+hpHeight-iconSize - index*50;
        ctx.drawImage(icon,drawX,drawY,iconSize,iconSize);
        ctx.fillStyle="white";
        ctx.font="22px Arial";
        ctx.fillText(`${Math.ceil(s.timeLeft)}s`,drawX+iconSize+5,drawY+iconSize-5);
    });

    // Hamburger menu garis 3
    ctx.fillStyle="white";
    ctx.fillRect(canvas.width-menuSize-10,10,menuSize,6);
    ctx.fillRect(canvas.width-menuSize-10,20,menuSize,6);
    ctx.fillRect(canvas.width-menuSize-10,30,menuSize,6);

    // Game Over
    if(player.hp<=0){
        gameOver = true;
        ctx.fillStyle="white";
        ctx.font="40px Arial";
        ctx.textAlign="center";
        ctx.fillText("GAME OVER",canvas.width/2,canvas.height/2);
        // Tombol restart
        ctx.fillStyle="darkgray";
        ctx.fillRect(restartButton.x, restartButton.y, restartButton.width, restartButton.height);
        ctx.fillStyle="white";
        ctx.font="30px Arial";
        ctx.fillText(restartButton.text,canvas.width/2,restartButton.y+40);
        if(autoShootInterval) clearInterval(autoShootInterval);
        if(bgm){ bgm.pause(); bgm.currentTime=0; }
        return;
    }

    requestAnimationFrame(gameLoop);
}

// ======================
// Start loop after images loaded
// ======================
let imagesLoaded=0;
[playerImg,enemyImg,explosionImg,skillBulletImg,skillShieldImg,shieldCircleImg].forEach(img=>{
    img.onload=()=>{
        imagesLoaded++;
        if(imagesLoaded===6) gameLoop();
    };
});