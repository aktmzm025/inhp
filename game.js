// 게임 상태 관리
class GameState {
    constructor() {
        this.player = {
            id: null,
            name: '전사',
            hp: 100,
            maxHp: 100,
            atk: 20,
            luck: 8,
            gold: 1000,
            session: 'Fire',
            stage: 1,
            skills: ['SKILL_001', 'SKILL_002', 'SKILL_003', 'SKILL_004'],
            statusEffects: []
        };
        
        this.currentMonster = null;
        this.battleLog = [];
        this.isInBattle = false;
        this.defeatedMonsters = 0;
        
        this.monsters = {
            Fire: [
                { name: '화염 슬라임', hp: 60, atk: 15, element: '불', icon: '🔥' },
                { name: '불꽃 정령', hp: 80, atk: 18, element: '불', icon: '🔥' },
                { name: '용암 골렘', hp: 120, atk: 25, element: '불', icon: '🌋' }
            ],
            Water: [
                { name: '물방울 슬라임', hp: 55, atk: 12, element: '물', icon: '💧' },
                { name: '바다 정령', hp: 75, atk: 16, element: '물', icon: '🌊' },
                { name: '얼음 골렘', hp: 100, atk: 22, element: '물', icon: '❄️' }
            ],
            Grass: [
                { name: '초원 슬라임', hp: 50, atk: 10, element: '풀', icon: '🌱' },
                { name: '숲 정령', hp: 70, atk: 14, element: '풀', icon: '🌲' },
                { name: '나무 골렘', hp: 110, atk: 20, element: '풀', icon: '🌳' }
            ]
        };
        
        this.skills = {
            'SKILL_001': { name: '강타', damage: [15, 25], cost: 0, description: '강력한 물리 공격' },
            'SKILL_002': { name: '연속 공격', damage: [10, 15], cost: 5, description: '2번 연속 공격', hits: 2 },
            'SKILL_003': { name: '방어', damage: [0, 0], cost: 0, description: '다음 공격 데미지 50% 감소', defense: true },
            'SKILL_004': { name: '회복', damage: [0, 0], cost: 10, description: 'HP를 30 회복', heal: 30 }
        };
    }
    
    // 로컬 스토리지에서 게임 데이터 로드
    loadGameData() {
        const userData = getCurrentUser();
        if (userData) {
            this.player.id = userData.id;
            this.player.gold = userData.gold || 1000;
            
            // 플레이어 데이터가 있으면 로드
            if (userData.playerData) {
                const pd = userData.playerData;
                this.player.name = pd.Using_Character || '전사';
                this.player.hp = pd.curr_hp || 100;
                this.player.maxHp = pd.max_hp || 100;
                this.player.atk = pd.atk || 20;
                this.player.luck = pd.luck || 8;
                this.player.session = pd.WhereSession || 'Fire';
                this.player.stage = pd.WhereStage || 1;
                
                try {
                    this.player.skills = JSON.parse(pd.Using_Skill || '["SKILL_001","SKILL_002","SKILL_003","SKILL_004"]');
                } catch (e) {
                    this.player.skills = ['SKILL_001', 'SKILL_002', 'SKILL_003', 'SKILL_004'];
                }
            }
        }
    }
    
    // 새로운 몬스터 생성
    generateMonster() {
        const sessionMonsters = this.monsters[this.player.session] || this.monsters.Fire;
        const monsterTemplate = sessionMonsters[Math.floor(Math.random() * sessionMonsters.length)];
        
        // 스테이지에 따른 몬스터 능력치 조정
        const stageMultiplier = 1 + (this.player.stage - 1) * 0.3;
        
        this.currentMonster = {
            name: monsterTemplate.name,
            hp: Math.floor(monsterTemplate.hp * stageMultiplier),
            maxHp: Math.floor(monsterTemplate.hp * stageMultiplier),
            atk: Math.floor(monsterTemplate.atk * stageMultiplier),
            element: monsterTemplate.element,
            icon: monsterTemplate.icon,
            statusEffects: []
        };
    }
    
    // 전투 시작
    startBattle() {
        this.generateMonster();
        this.isInBattle = true;
        this.addBattleLog('system', `${this.currentMonster.name}와의 전투가 시작되었습니다!`);
        this.updateUI();
    }
    
    // 플레이어 공격
    playerAttack() {
        if (!this.isInBattle || !this.currentMonster) return;
        
        const damage = this.calculateDamage(this.player.atk, this.player.luck);
        this.currentMonster.hp = Math.max(0, this.currentMonster.hp - damage);
        
        this.addBattleLog('player', `${this.player.name}의 공격! ${damage}의 데미지를 입혔습니다.`);
        
        if (this.currentMonster.hp <= 0) {
            this.victory();
        } else {
            setTimeout(() => this.monsterAttack(), 1000);
        }
        
        this.updateUI();
    }
    
    // 스킬 사용
    useSkill(skillId) {
        if (!this.isInBattle || !this.currentMonster) return;
        
        const skill = this.skills[skillId];
        if (!skill) return;
        
        // 스킬 효과 적용
        if (skill.heal) {
            const healAmount = skill.heal;
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
            this.addBattleLog('player', `${skill.name} 사용! HP가 ${healAmount} 회복되었습니다.`);
        } else if (skill.defense) {
            this.player.statusEffects.push({ type: 'defense', turns: 1 });
            this.addBattleLog('player', `${skill.name} 사용! 방어 상태가 되었습니다.`);
        } else {
            const hits = skill.hits || 1;
            let totalDamage = 0;
            
            for (let i = 0; i < hits; i++) {
                const damage = this.calculateSkillDamage(skill.damage);
                totalDamage += damage;
                this.currentMonster.hp = Math.max(0, this.currentMonster.hp - damage);
            }
            
            this.addBattleLog('player', `${skill.name} 사용! ${totalDamage}의 데미지를 입혔습니다.`);
        }
        
        if (this.currentMonster.hp <= 0) {
            this.victory();
        } else {
            setTimeout(() => this.monsterAttack(), 1000);
        }
        
        this.hideSkillPanel();
        this.updateUI();
    }
    
    // 몬스터 공격
    monsterAttack() {
        if (!this.isInBattle || !this.currentMonster || this.currentMonster.hp <= 0) return;
        
        let damage = this.calculateDamage(this.currentMonster.atk);
        
        // 방어 상태 확인
        const defenseEffect = this.player.statusEffects.find(effect => effect.type === 'defense');
        if (defenseEffect) {
            damage = Math.floor(damage / 2);
            this.addBattleLog('monster', `${this.currentMonster.name}의 공격! 방어 효과로 ${damage}의 데미지만 받았습니다.`);
            // 방어 효과 제거
            this.player.statusEffects = this.player.statusEffects.filter(effect => effect.type !== 'defense');
        } else {
            this.addBattleLog('monster', `${this.currentMonster.name}의 공격! ${damage}의 데미지를 받았습니다.`);
        }
        
        this.player.hp = Math.max(0, this.player.hp - damage);
        
        if (this.player.hp <= 0) {
            this.gameOver();
        }
        
        this.updateUI();
    }
    
    // 데미지 계산
    calculateDamage(baseAtk, luck = 0) {
        const variance = 0.2; // 20% 변동
        let damage = baseAtk * (1 - variance + Math.random() * variance * 2);
        
        // 행운에 따른 크리티컬 히트
        if (luck > 0 && Math.random() < luck / 100) {
            damage *= 1.5;
        }
        
        return Math.floor(damage);
    }
    
    // 스킬 데미지 계산
    calculateSkillDamage(damageRange) {
        const [min, max] = damageRange;
        return Math.floor(min + Math.random() * (max - min + 1));
    }
    
    // 승리 처리
    victory() {
        this.isInBattle = false;
        this.defeatedMonsters++;
        
        const goldReward = 30 + this.player.stage * 20;
        const expReward = 15 + this.player.stage * 10;
        
        this.player.gold += goldReward;
        
        this.addBattleLog('system', `${this.currentMonster.name}를 처치했습니다!`);
        this.addBattleLog('system', `골드 +${goldReward}, 경험치 +${expReward}`);
        
        // 승리 모달 표시
        this.showVictoryModal(goldReward, expReward);
        
        this.currentMonster = null;
        this.updateUI();
    }
    
    // 게임 오버 처리
    gameOver() {
        this.isInBattle = false;
        this.addBattleLog('system', '전투에서 패배했습니다...');
        this.showGameOverModal();
    }
    
    // 다음 스테이지로 진행
    nextStage() {
        this.player.stage++;
        this.player.hp = this.player.maxHp; // HP 완전 회복
        this.addBattleLog('system', `Stage ${this.player.stage}로 진행합니다.`);
        this.startBattle();
    }
    
    // 전투 로그 추가
    addBattleLog(type, message) {
        this.battleLog.push({ type, message, timestamp: Date.now() });
        
        // 로그가 너무 많으면 오래된 것 제거
        if (this.battleLog.length > 50) {
            this.battleLog = this.battleLog.slice(-30);
        }
        
        this.updateBattleLog();
    }
    
    // UI 업데이트
    updateUI() {
        // 플레이어 정보 업데이트
        document.getElementById('playerHp').textContent = `${this.player.hp}/${this.player.maxHp}`;
        document.getElementById('playerAtk').textContent = this.player.atk;
        document.getElementById('playerLuck').textContent = this.player.luck;
        document.getElementById('playerGold').textContent = this.player.gold;
        
        // 플레이어 카드 업데이트
        document.getElementById('playerName').textContent = this.player.name;
        document.getElementById('playerHpStat').textContent = this.player.hp;
        document.getElementById('playerAtkStat').textContent = this.player.atk;
        document.getElementById('playerLuckStat').textContent = this.player.luck;
        
        // 몬스터 정보 업데이트
        if (this.currentMonster) {
            document.getElementById('monsterAvatar').textContent = this.currentMonster.icon;
            document.getElementById('monsterName').textContent = this.currentMonster.name;
            document.getElementById('monsterHpStat').textContent = this.currentMonster.hp;
            document.getElementById('monsterAtkStat').textContent = this.currentMonster.atk;
        }
        
        // 스테이지 정보 업데이트
        document.getElementById('stageTitle').textContent = `${this.player.session} Session - Stage ${this.player.stage}`;
        document.getElementById('currentSession').textContent = this.player.session;
        document.getElementById('currentStage').textContent = this.player.stage;
        document.getElementById('defeatedMonsters').textContent = this.defeatedMonsters;
        
        // 전투 버튼 상태 업데이트
        const battleActions = document.getElementById('battleActions');
        if (this.isInBattle) {
            battleActions.style.display = 'flex';
        } else {
            battleActions.style.display = 'none';
            document.getElementById('nextStageBtn').style.display = 'block';
        }
        
        // 상태 효과 표시
        this.updateStatusEffects();
    }
    
    // 상태 효과 UI 업데이트
    updateStatusEffects() {
        const playerStatusElement = document.getElementById('playerStatus');
        const monsterStatusElement = document.getElementById('monsterStatus');
        
        // 플레이어 상태 효과
        playerStatusElement.innerHTML = '';
        this.player.statusEffects.forEach(effect => {
            const statusBadge = document.createElement('span');
            statusBadge.className = 'stat-badge';
            statusBadge.textContent = effect.type === 'defense' ? '🛡️' : '';
            playerStatusElement.appendChild(statusBadge);
        });
        
        // 몬스터 상태 효과 (향후 확장용)
        if (this.currentMonster) {
            monsterStatusElement.innerHTML = '';
        }
    }
    
    // 전투 로그 UI 업데이트
    updateBattleLog() {
        const logContent = document.getElementById('battleLogContent');
        if (!logContent) return;
        
        // 최근 10개 로그만 표시
        const recentLogs = this.battleLog.slice(-10);
        
        logContent.innerHTML = recentLogs.map(log => 
            `<div class="log-entry ${log.type}">${log.message}</div>`
        ).join('');
        
        // 스크롤을 맨 아래로
        logContent.scrollTop = logContent.scrollHeight;
    }
    
    // 스킬 패널 표시
    showSkillPanel() {
        const panel = document.getElementById('skillPanel');
        const skillList = document.getElementById('skillList');
        
        skillList.innerHTML = '';
        
        this.player.skills.forEach(skillId => {
            const skill = this.skills[skillId];
            if (!skill) return;
            
            const skillCard = document.createElement('div');
            skillCard.className = 'skill-card';
            skillCard.innerHTML = `
                <div class="skill-name">${skill.name}</div>
                <div class="skill-description">${skill.description}</div>
                ${skill.cost > 0 ? `<div class="skill-cost">MP: ${skill.cost}</div>` : ''}
            `;
            
            skillCard.addEventListener('click', () => this.useSkill(skillId));
            skillList.appendChild(skillCard);
        });
        
        panel.style.display = 'block';
    }
    
    // 스킬 패널 숨김
    hideSkillPanel() {
        document.getElementById('skillPanel').style.display = 'none';
    }
    
    // 아이템 패널 표시
    showItemPanel() {
        document.getElementById('itemPanel').style.display = 'block';
    }
    
    // 아이템 패널 숨김
    hideItemPanel() {
        document.getElementById('itemPanel').style.display = 'none';
    }
    
    // 승리 모달 표시
    showVictoryModal(goldReward, expReward) {
        const modal = document.getElementById('victoryModal');
        document.getElementById('goldReward').textContent = goldReward;
        document.getElementById('expReward').textContent = expReward;
        modal.classList.add('show');
    }
    
    // 게임 오버 모달 표시
    showGameOverModal() {
        const modal = document.getElementById('gameOverModal');
        document.getElementById('finalStage').textContent = this.player.stage;
        document.getElementById('finalMonsters').textContent = this.defeatedMonsters;
        modal.classList.add('show');
    }
    
    // 게임 재시작
    restartGame() {
        // 게임 상태 초기화
        this.player.hp = this.player.maxHp;
        this.player.stage = 1;
        this.defeatedMonsters = 0;
        this.battleLog = [];
        this.isInBattle = false;
        this.currentMonster = null;
        
        // 모달 닫기
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('show');
        });
        
        // 게임 시작
        this.startBattle();
    }
}

// 전역 게임 인스턴스
let gameState;

// DOM 로드 후 초기화
document.addEventListener('DOMContentLoaded', function() {
    // 게임 상태 초기화
    gameState = new GameState();
    gameState.loadGameData();
    
    // 이벤트 리스너 설정
    setupEventListeners();
    
    // 첫 번째 전투 시작
    gameState.startBattle();
});

// 이벤트 리스너 설정
function setupEventListeners() {
    // 전투 액션 버튼들
    document.getElementById('attackBtn')?.addEventListener('click', () => {
        gameState.playerAttack();
    });
    
    document.getElementById('skillBtn')?.addEventListener('click', () => {
        gameState.showSkillPanel();
    });
    
    document.getElementById('itemBtn')?.addEventListener('click', () => {
        gameState.showItemPanel();
    });
    
    // 패널 취소 버튼들
    document.getElementById('cancelSkillBtn')?.addEventListener('click', () => {
        gameState.hideSkillPanel();
    });
    
    document.getElementById('cancelItemBtn')?.addEventListener('click', () => {
        gameState.hideItemPanel();
    });
    
    // 다음 스테이지 버튼
    document.getElementById('nextStageBtn')?.addEventListener('click', () => {
        gameState.nextStage();
    });
    
    // 모달 버튼들
    document.getElementById('continueBtn')?.addEventListener('click', () => {
        document.getElementById('victoryModal').classList.remove('show');
        gameState.startBattle();
    });
    
    document.getElementById('restartGameBtn')?.addEventListener('click', () => {
        gameState.restartGame();
    });
    
    document.getElementById('exitGameBtn')?.addEventListener('click', () => {
        window.location.href = '/';
    });
    
    // 게임 컨트롤 버튼들
    document.getElementById('pauseBtn')?.addEventListener('click', () => {
        // 일시정지 기능 (향후 구현)
        alert('일시정지 기능은 곧 추가될 예정입니다.');
    });
    
    document.getElementById('menuBtn')?.addEventListener('click', () => {
        // 메뉴 기능 (향후 구현)
        if (confirm('메인 메뉴로 돌아가시겠습니까?')) {
            window.location.href = '/';
        }
    });
    
    // 아이템 사용 (데모용)
    document.querySelectorAll('.item-card').forEach(card => {
        card.addEventListener('click', function() {
            const itemName = this.querySelector('.item-name').textContent;
            
            if (itemName === '체력 포션') {
                const healAmount = 50;
                gameState.player.hp = Math.min(gameState.player.maxHp, gameState.player.hp + healAmount);
                gameState.addBattleLog('player', `체력 포션 사용! HP가 ${healAmount} 회복되었습니다.`);
                gameState.updateUI();
            }
            
            gameState.hideItemPanel();
        });
    });
}

// 유틸리티 함수들
function getCurrentUser() {
    const userDataString = localStorage.getItem('currentUser');
    if (userDataString) {
        try {
            return JSON.parse(userDataString);
        } catch (e) {
            console.error('사용자 데이터 파싱 오류:', e);
        }
    }
    return null;
}

// 페이지 로드 시 인증 확인
window.addEventListener('load', function() {
    const user = getCurrentUser();
    if (!user) {
        if (confirm('로그인이 필요한 서비스입니다. 로그인 페이지로 이동하시겠습니까?')) {
            window.location.href = '/login';
        } else {
            window.location.href = '/';
        }
        return;
    }
    
    // 로그인된 사용자 환영 메시지
    console.log(`환영합니다, ${user.nickname}님!`);
});