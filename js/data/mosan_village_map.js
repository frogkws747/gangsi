/**
 * 모산리 시작 마을 맵 데이터 (방식 A: 통짜 베이스 + 동일 좌표 0px 오버레이)
 * - 원본 해상도: 1530x2720 (정확한 18x32 격자, 1타일 = 85px)
 * - 렌더 순서: baseImage -> riverRipples(Canvas 도트 반짝임) -> Y-정렬 캐릭터/NPC -> overlayImage
 */
(function () {
  window.Moshan = window.Moshan || {};
  window.Moshan.data = window.Moshan.data || {};
  window.Moshan.data.maps = window.Moshan.data.maps || {};
  window.Moshan.data.maps.mosanVillage = {
  "id": "mosanVillage",
  "name": "모산리 (시작 마을)",
  "method": "A_SINGLE_BASE_PLUS_OVERLAY",
  "width": 1530,
  "height": 2720,
  "cols": 18,
  "rows": 32,
  "tileSize": 85,
  "assets": {
    "baseImage": "./assets/maps/mosan_village_base.webp",
    "baseFallbackPng": "./assets/maps/mosan_village_base.png",
    "overlayImage": "./assets/maps/mosan_village_overlay.webp",
    "overlayFallbackPng": "./assets/maps/mosan_village_overlay.png"
  },
  "tileLegend": {
    "0": "walkable",
    "1": "blocked",
    "2": "easter_egg_grass",
    "3": "river_water",
    "4": "portal_or_door"
  },
  "collisionGrid": [
    "111111110011111133",
    "111111110011111133",
    "111111110011111331",
    "111111114411111331",
    "111111110011113311",
    "111111110011113311",
    "110000110000133111",
    "100000000000000011",
    "111011110000003111",
    "111011110011113111",
    "111011110011111111",
    "000000000001111111",
    "110011110011111111",
    "110011110011111111",
    "110040000004040400",
    "000000000000000000",
    "000000000000000000",
    "111111100001110011",
    "111111100000000111",
    "111111100001111111",
    "110011100001111111",
    "100011100001111111",
    "111011100001111111",
    "111011100002221111",
    "111011100002221111",
    "100000000002220011",
    "100000000000000003",
    "333333330033333033",
    "333333300033330033",
    "111111110011110011",
    "111111110011111111",
    "111111110011111111"
  ],
  "spawns": {
    "player": {
      "name": "김이단",
      "col": 6,
      "row": 15,
      "px": 532,
      "py": 1345,
      "facing": "right",
      "note": "모산파 출장소 문 바로 앞 시작 지점"
    },
    "starterJiangshi": {
      "name": "게으른 스타터 강시",
      "col": 7,
      "row": 15,
      "px": 594,
      "py": 1350,
      "facing": "right"
    },
    "tutorialRival": {
      "name": "라이벌 도사 (1대1 튜토리얼)",
      "col": 9,
      "row": 15,
      "px": 805,
      "py": 1355,
      "facing": "left",
      "triggerCols": [
        7,
        8
      ],
      "triggerRows": [
        14,
        15,
        16
      ],
      "triggerNote": "출장소에서 2~3칸 앞으로 걸어 나오면 느낌표(!) 뜨며 1대1 튜토리얼 배틀 개시"
    }
  },
  "portals": [
    {
      "id": "nightMountain",
      "name": "밤산 출몰지 입구",
      "tiles": [
        [
          8,
          3
        ],
        [
          9,
          3
        ]
      ],
      "target": "mountain_01"
    },
    {
      "id": "moshanOffice",
      "name": "모산파 출장소",
      "tiles": [
        [
          4,
          14
        ]
      ],
      "target": "office_interior"
    },
    {
      "id": "convStore",
      "name": "24시 편의점",
      "tiles": [
        [
          11,
          14
        ]
      ],
      "target": "conv_store"
    },
    {
      "id": "pawnShop",
      "name": "전당포",
      "tiles": [
        [
          13,
          14
        ]
      ],
      "target": "pawn_shop"
    },
    {
      "id": "hardwareShop",
      "name": "철물점",
      "tiles": [
        [
          15,
          14
        ]
      ],
      "target": "hardware_shop"
    }
  ],
  "easterEggs": [
    {
      "id": "mosan_golden_grass",
      "name": "반짝이는 숨은 풀숲",
      "col": 12,
      "row": 24,
      "px": 1068,
      "py": 2075,
      "hiddenFromLedgerUntilFound": true,
      "hint": "마을 어딘가 울타리 너머 풀숲에서 금빛이 반짝인다는 소문이 있다."
    }
  ],
  "npcs": [
    {
      "id": "npc_go_dalbae",
      "name": "고달배",
      "col": 4,
      "row": 16,
      "facing": "right",
      "role": "partner",
      "sprite": "go"
    },
    {
      "id": "npc_neighbor_office",
      "name": "동네 아주머니",
      "col": 5,
      "row": 14,
      "facing": "down",
      "role": "rumor"
    },
    {
      "id": "npc_elder_road",
      "name": "모산리 어르신",
      "col": 9,
      "row": 19,
      "facing": "up",
      "role": "lore"
    },
    {
      "id": "npc_east_runner",
      "name": "편의점 단골",
      "col": 15,
      "row": 15,
      "facing": "left",
      "role": "side_request"
    }
  ],
  "riverRipples": [
    {
      "x": 1430,
      "y": 118,
      "phase": 0.72
    },
    {
      "x": 1486,
      "y": 118,
      "phase": 1.68
    },
    {
      "x": 1430,
      "y": 162,
      "phase": 1.3
    },
    {
      "x": 1374,
      "y": 250,
      "phase": 1.49
    },
    {
      "x": 1318,
      "y": 338,
      "phase": 1.68
    },
    {
      "x": 1262,
      "y": 426,
      "phase": 1.87
    },
    {
      "x": 1318,
      "y": 426,
      "phase": 2.82
    },
    {
      "x": 1150,
      "y": 558,
      "phase": 1.68
    },
    {
      "x": 1206,
      "y": 558,
      "phase": 2.64
    },
    {
      "x": 1206,
      "y": 602,
      "phase": 3.21
    },
    {
      "x": 1150,
      "y": 690,
      "phase": 3.4
    },
    {
      "x": 1150,
      "y": 734,
      "phase": 3.97
    },
    {
      "x": 1206,
      "y": 734,
      "phase": 4.92
    },
    {
      "x": 1206,
      "y": 778,
      "phase": 5.5
    },
    {
      "x": 1262,
      "y": 866,
      "phase": 1.31
    },
    {
      "x": 1206,
      "y": 2318,
      "phase": 0.4
    },
    {
      "x": 1262,
      "y": 2318,
      "phase": 1.35
    },
    {
      "x": 1430,
      "y": 2318,
      "phase": 4.2
    },
    {
      "x": 1486,
      "y": 2318,
      "phase": 5.16
    },
    {
      "x": 534,
      "y": 2362,
      "phase": 2.1
    },
    {
      "x": 590,
      "y": 2362,
      "phase": 3.06
    },
    {
      "x": 646,
      "y": 2362,
      "phase": 4.01
    },
    {
      "x": 870,
      "y": 2362,
      "phase": 1.54
    },
    {
      "x": 926,
      "y": 2362,
      "phase": 2.49
    },
    {
      "x": 982,
      "y": 2362,
      "phase": 3.44
    },
    {
      "x": 1038,
      "y": 2362,
      "phase": 4.39
    },
    {
      "x": 1094,
      "y": 2362,
      "phase": 5.34
    },
    {
      "x": 1150,
      "y": 2362,
      "phase": 0.02
    },
    {
      "x": 422,
      "y": 2406,
      "phase": 0.77
    },
    {
      "x": 478,
      "y": 2406,
      "phase": 1.72
    }
  ]
};
})();
