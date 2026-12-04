<template>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 46.84" width="920" height="468.4">
    <defs>
      <linearGradient id="snowG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" />
        <stop offset="0.55" stop-color="#eef4ff" />
        <stop offset="1" stop-color="#c3d6f4" />
      </linearGradient>
      <linearGradient id="platFront" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f6f9ff" />
        <stop offset=".55" stop-color="#cfdef5" />
        <stop offset="1" stop-color="#9fb7e0" />
      </linearGradient>
      <linearGradient id="platTop" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" />
        <stop offset="1" stop-color="#e3ecfb" />
      </linearGradient>
      <linearGradient id="slash" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#7ff5da" />
        <stop offset=".5" stop-color="#2ec9ab" />
        <stop offset="1" stop-color="#17917e" />
      </linearGradient>
      <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffe27a" />
        <stop offset=".5" stop-color="#f2b02a" />
        <stop offset="1" stop-color="#b8791a" />
      </linearGradient>
      <linearGradient id="red" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ff5a55" />
        <stop offset="1" stop-color="#c4121d" />
      </linearGradient>
      <linearGradient id="gRed" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f0383a" />
        <stop offset="1" stop-color="#b50f1b" />
      </linearGradient>
      <linearGradient id="gGreen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#2fbf6a" />
        <stop offset="1" stop-color="#0f7a3c" />
      </linearGradient>
      <linearGradient id="gOrange" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffa73f" />
        <stop offset="1" stop-color="#e0590f" />
      </linearGradient>
      <linearGradient id="gBlue" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#5aa7ff" />
        <stop offset="1" stop-color="#1c4fb8" />
      </linearGradient>
      <linearGradient id="gPurple" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#b57cf0" />
        <stop offset="1" stop-color="#5a2a9a" />
      </linearGradient>
      <linearGradient id="treeH" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#43c96d" />
        <stop offset=".5" stop-color="#20954f" />
        <stop offset="1" stop-color="#0e5f33" />
      </linearGradient>
      <linearGradient id="treeV" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".12" />
        <stop offset=".55" stop-color="#000" stop-opacity="0" />
        <stop offset="1" stop-color="#000" stop-opacity=".38" />
      </linearGradient>
      <radialGradient id="oGold" cx=".35" cy=".3" r=".85">
        <stop offset="0" stop-color="#fff0a0" />
        <stop offset=".55" stop-color="#f2b437" />
        <stop offset="1" stop-color="#a86a14" />
      </radialGradient>
      <radialGradient id="oRed" cx=".35" cy=".3" r=".85">
        <stop offset="0" stop-color="#ff8a7a" />
        <stop offset=".55" stop-color="#d82a30" />
        <stop offset="1" stop-color="#7d0f1a" />
      </radialGradient>
      <radialGradient id="oLime" cx=".35" cy=".3" r=".85">
        <stop offset="0" stop-color="#e9ff9a" />
        <stop offset=".55" stop-color="#9bd83a" />
        <stop offset="1" stop-color="#4a8a14" />
      </radialGradient>
      <linearGradient id="starG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fff2a0" />
        <stop offset=".5" stop-color="#f6c342" />
        <stop offset="1" stop-color="#c98a1a" />
      </linearGradient>
      <radialGradient id="starGlow">
        <stop offset="0" stop-color="#ffe27a" stop-opacity=".65" />
        <stop offset="1" stop-color="#ffe27a" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="sparkHalo">
        <stop offset="0" stop-color="#ffb52e" stop-opacity=".55" />
        <stop offset=".5" stop-color="#ffb52e" stop-opacity=".25" />
        <stop offset="1" stop-color="#ffb52e" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="flakeHalo">
        <stop offset="0" stop-color="#8aa9dc" stop-opacity=".5" />
        <stop offset=".5" stop-color="#8aa9dc" stop-opacity=".22" />
        <stop offset="1" stop-color="#8aa9dc" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="softA">
        <stop offset="0" stop-color="#6f94d6" />
        <stop offset=".5" stop-color="#6f94d6" stop-opacity=".65" />
        <stop offset="1" stop-color="#6f94d6" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="softB">
        <stop offset="0" stop-color="#a9c3f0" />
        <stop offset=".5" stop-color="#a9c3f0" stop-opacity=".65" />
        <stop offset="1" stop-color="#a9c3f0" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="softD">
        <stop offset="0" stop-color="#1a3558" />
        <stop offset=".5" stop-color="#1a3558" stop-opacity=".65" />
        <stop offset="1" stop-color="#1a3558" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="softL">
        <stop offset="0" stop-color="#6d93c9" />
        <stop offset=".5" stop-color="#6d93c9" stop-opacity=".65" />
        <stop offset="1" stop-color="#6d93c9" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="softShadow">
        <stop offset="0" stop-color="#6d8cc2" />
        <stop offset=".55" stop-color="#6d8cc2" stop-opacity=".85" />
        <stop offset="1" stop-color="#6d8cc2" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="softSmoke">
        <stop offset="0" stop-color="#a9c2e2" />
        <stop offset=".5" stop-color="#a9c2e2" stop-opacity=".65" />
        <stop offset="1" stop-color="#a9c2e2" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="softHat">
        <stop offset="0" stop-color="#5c060d" />
        <stop offset=".5" stop-color="#5c060d" stop-opacity=".65" />
        <stop offset="1" stop-color="#5c060d" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="softFur">
        <stop offset="0" stop-color="#9db8e6" />
        <stop offset=".5" stop-color="#9db8e6" stop-opacity=".65" />
        <stop offset="1" stop-color="#9db8e6" stop-opacity="0" />
      </radialGradient>
      <path
        id="tierP"
        d="M0 0 C16 20 36 38 58 56 C76 70 92 84 104 100 Q100 106 96 108 Q86 100 76 98 Q66 104 58 108 Q48 100 38 98 Q28 104 20 108 Q10 100 0 98 Q-10 100 -20 108 Q-28 104 -38 98 Q-48 100 -58 108 Q-66 104 -76 98 Q-86 100 -96 108 Q-100 106 -104 100 C-92 84 -76 70 -58 56 C-36 38 -16 20 0 0Z"
      />
      <g id="tier">
        <use href="#tierP" fill="url(#treeH)" />
        <path
          class="tl"
          d="M-2 10 Q-24 52 -54 106"
          stroke="#9af0b4"
          stroke-opacity=".45"
          stroke-width="2.5"
        />
        <path
          class="tl"
          d="M2 14 Q-4 56 -20 104"
          stroke="#9af0b4"
          stroke-opacity=".35"
          stroke-width="2.2"
        />
        <path
          class="tl"
          d="M-30 40 Q-50 66 -84 98"
          stroke="#9af0b4"
          stroke-opacity=".3"
          stroke-width="2"
        />
        <path
          class="tl"
          d="M4 14 Q22 56 56 106"
          stroke="#06361c"
          stroke-opacity=".55"
          stroke-width="2.5"
        />
        <path
          class="tl"
          d="M-2 12 Q6 60 22 104"
          stroke="#06361c"
          stroke-opacity=".5"
          stroke-width="2.2"
        />
        <path
          class="tl"
          d="M30 40 Q52 66 86 98"
          stroke="#06361c"
          stroke-opacity=".45"
          stroke-width="2"
        />
        <use href="#tierP" fill="url(#treeV)" />
        <path
          class="tl"
          d="M0 0 C-16 20 -36 38 -58 56 C-76 70 -92 84 -104 100"
          stroke="#c9ffd6"
          stroke-opacity=".55"
          stroke-width="1"
        />
        <path
          d="M-60 64 Q-46 78 -30 68 Q-15 82 0 70 Q15 82 30 68 Q46 78 60 64 Q46 54 32 58 Q16 48 0 56 Q-16 48 -32 58 Q-46 54 -60 64Z"
          fill="#8fa9d9"
        />
        <path
          d="M-60 60 Q-46 74 -30 64 Q-15 78 0 66 Q15 78 30 64 Q46 74 60 60 Q46 50 32 54 Q16 44 0 52 Q-16 44 -32 54 Q-46 50 -60 60Z"
          fill="url(#snowG)"
          stroke="#c6d8f3"
          stroke-width="1.5"
          vector-effect="non-scaling-stroke"
        />
        <g fill="#f4f8ff" stroke="#c6d8f3" stroke-width="1" vector-effect="non-scaling-stroke">
          <ellipse cx="96" cy="105" rx="8" ry="4.5" />
          <ellipse cx="58" cy="105" rx="8" ry="4.5" />
          <ellipse cx="20" cy="105" rx="8" ry="4.5" />
          <ellipse cx="-20" cy="105" rx="8" ry="4.5" />
          <ellipse cx="-58" cy="105" rx="8" ry="4.5" />
          <ellipse cx="-96" cy="105" rx="8" ry="4.5" />
        </g>
      </g>
      <g id="ornH">
        <circle cx=".1" cy=".16" r="1" fill="#000" opacity=".3" />
        <circle r="1" />
        <circle
          r="1"
          fill="none"
          stroke="#000"
          stroke-opacity=".3"
          stroke-width="1.2"
          vector-effect="non-scaling-stroke"
        />
        <ellipse cx=".18" cy=".62" rx=".52" ry=".24" fill="#fff" opacity=".14" />
        <rect
          x="-.22"
          y="-1.24"
          width=".44"
          height=".3"
          rx=".07"
          fill="#d9b04a"
          stroke="#8a6414"
          stroke-width=".9"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M-.22 -1.1 H.22"
          stroke="#8a6414"
          stroke-width=".8"
          vector-effect="non-scaling-stroke"
          opacity=".7"
        />
        <circle
          cx="0"
          cy="-1.4"
          r=".13"
          fill="none"
          stroke="#e0b94f"
          stroke-width="1.4"
          vector-effect="non-scaling-stroke"
        />
        <ellipse
          cx="-.36"
          cy="-.4"
          rx=".2"
          ry=".12"
          fill="#fff"
          opacity=".8"
          transform="rotate(-35 -.36 -.4)"
        />
        <circle cx="-.58" cy="-.12" r=".05" fill="#fff" opacity=".6" />
      </g>
      <radialGradient id="sparkG" cx="0.5" cy="0.5" r="0.55">
        <stop offset="0" stop-color="#fff0a8" />
        <stop offset="0.45" stop-color="#ffd04a" />
        <stop offset="1" stop-color="#f59a16" />
      </radialGradient>
      <path
        id="sparkPath"
        d="M0 -24 C2 -9 9 -2.5 24 0 C9 2.5 2 9 0 24 C-2 9 -9 2.5 -24 0 C-9 -2.5 -2 -9 0 -24Z"
      />
      <g id="spark">
        <circle r="30" fill="url(#sparkHalo)" />
        <use href="#sparkPath" fill="url(#sparkG)" />
        <use href="#sparkPath" fill="#fff6cc" opacity="0.9" transform="scale(0.32)" />
      </g>
      <g id="arm">
        <path d="M0 -6 V-38 M0 -15 L-10 -25 M0 -15 L10 -25 M0 -26 L-8 -34 M0 -26 L8 -34" />
      </g>
      <g id="armsAll" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <use href="#arm" />
        <use href="#arm" transform="rotate(60)" />
        <use href="#arm" transform="rotate(120)" />
        <use href="#arm" transform="rotate(180)" />
        <use href="#arm" transform="rotate(240)" />
        <use href="#arm" transform="rotate(300)" />
      </g>
      <g id="flake">
        <circle r="34" fill="url(#flakeHalo)" />
        <use href="#armsAll" stroke="#86a6da" stroke-width="9" />
        <use href="#armsAll" stroke="#ffffff" stroke-width="5" />
        <polygon
          points="0,-10 8.7,-5 8.7,5 0,10 -8.7,5 -8.7,-5"
          fill="#ffffff"
          stroke="#86a6da"
          stroke-width="2.5"
          stroke-linejoin="round"
        />
        <polygon points="0,-5.5 4.8,-2.8 4.8,2.8 0,5.5 -4.8,2.8 -4.8,-2.8" fill="#e6efff" />
      </g>
      <radialGradient id="bulbGlow" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#ffe27a" stop-opacity="0.85" />
        <stop offset="0.35" stop-color="#ffcf4a" stop-opacity="0.45" />
        <stop offset="1" stop-color="#ffb52a" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="bulbG" cx="0.45" cy="0.55" r="0.65">
        <stop offset="0" stop-color="#fffdea" />
        <stop offset="0.45" stop-color="#ffe676" />
        <stop offset="1" stop-color="#ffae22" />
      </radialGradient>
      <linearGradient id="socketG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#5a5a52" />
        <stop offset="0.4" stop-color="#2c2c28" />
        <stop offset="1" stop-color="#121210" />
      </linearGradient>
      <g id="bulb">
        <circle cx="0" cy="22" r="32" fill="url(#bulbGlow)" />
        <path d="M0 -1 V4" stroke="#111" stroke-width="3" stroke-linecap="round" />
        <rect x="-5.2" y="2" width="10.4" height="9" rx="2" fill="url(#socketG)" />
        <path d="M-5.2 5 H5.2 M-5.2 8 H5.2" stroke="#6d6d62" stroke-width="0.9" opacity="0.8" />
        <path
          d="M-4.8 10.5 H4.8 C6.4 14.5 10.5 18.5 10 25.5 C9.5 32.5 4.5 36.5 0 36.5 C-4.5 36.5 -9.5 32.5 -10 25.5 C-10.5 18.5 -6.4 14.5 -4.8 10.5Z"
          fill="url(#bulbG)"
          stroke="#f1a41c"
          stroke-width="1"
        />
        <ellipse cx="0" cy="25" rx="4.6" ry="6.6" fill="#fffef0" opacity="0.9" />
        <path
          d="M-6.4 17 Q-8 22 -7 27"
          stroke="#ffffff"
          stroke-width="2.2"
          stroke-linecap="round"
          fill="none"
          opacity="0.85"
        />
      </g>
      <radialGradient id="sBody" cx="0.38" cy="0.28" r="0.85">
        <stop offset="0" stop-color="#ffffff" />
        <stop offset="0.55" stop-color="#f0f6ff" />
        <stop offset="1" stop-color="#bfd2f3" />
      </radialGradient>
      <radialGradient id="sHead" cx="0.4" cy="0.3" r="0.8">
        <stop offset="0" stop-color="#ffffff" />
        <stop offset="0.65" stop-color="#f4f8ff" />
        <stop offset="1" stop-color="#c6d8f5" />
      </radialGradient>
      <linearGradient id="sHat" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#34343d" />
        <stop offset="0.3" stop-color="#1a1a21" />
        <stop offset="1" stop-color="#0b0b0f" />
      </linearGradient>
      <linearGradient id="sBrim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#2a2a32" />
        <stop offset="1" stop-color="#09090c" />
      </linearGradient>
      <linearGradient id="sRed" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f23b3d" />
        <stop offset="1" stop-color="#bd1019" />
      </linearGradient>
      <linearGradient id="sCarrot" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#ff9a3a" />
        <stop offset="1" stop-color="#ff6a12" />
      </linearGradient>
      <clipPath id="clipBody"><ellipse cx="325" cy="565" rx="108" ry="68" /></clipPath>
      <clipPath id="clipHead"><circle cx="320" cy="440" r="58" /></clipPath>
      <path
        id="pileSnowman"
        d="M146 662 C140 632 150 598 176 584 C186 560 222 548 244 562 C264 570 276 596 272 620 L276 662Z"
      />
      <path
        id="snowmanMound"
        d="M120 742 Q128 716 158 708 Q178 694 212 698 Q238 688 268 698 Q300 696 318 716 Q336 722 340 742Z"
      />
      <linearGradient
        id="hatRed"
        gradientUnits="userSpaceOnUse"
        x1="1410"
        y1="318"
        x2="1570"
        y2="480"
      >
        <stop offset="0" stop-color="#f23b3d" />
        <stop offset=".5" stop-color="#d81c22" />
        <stop offset="1" stop-color="#a80f18" />
      </linearGradient>
      <linearGradient id="furBand" gradientUnits="userSpaceOnUse" x1="0" y1="372" x2="0" y2="496">
        <stop offset="0" stop-color="#ffffff" />
        <stop offset=".5" stop-color="#eef4ff" />
        <stop offset="1" stop-color="#c3d6f4" />
      </linearGradient>
      <radialGradient id="pomG" gradientUnits="userSpaceOnUse" cx="1558" cy="452" r="40">
        <stop offset="0" stop-color="#ffffff" />
        <stop offset=".7" stop-color="#f0f6ff" />
        <stop offset="1" stop-color="#c6d8f5" />
      </radialGradient>
      <path id="lN" d="M668 600 V490 Q668 448 725 448 Q782 448 782 495 V600" />
      <path
        id="lP"
        d="M862 450 V690 M862 490 Q862 448 940 448 Q1008 448 1008 520 Q1008 590 940 590 Q880 590 862 550"
      />
      <path
        id="lM"
        d="M1088 600 V490 Q1088 448 1135 448 Q1172 448 1172 490 V600 M1172 490 Q1172 448 1220 448 Q1258 448 1258 490 V600"
      />
      <path id="lX" d="M1335 440 L1470 590 M1475 440 L1335 590" />
      <path
        id="sN"
        d="M638 498 Q630 480 642 462 Q650 446 668 436 Q680 416 706 410 Q726 400 750 410 Q778 412 792 434 Q812 444 816 470 Q822 486 814 502 Q808 494 802 500 Q798 486 788 482 Q784 468 772 470 Q764 454 750 460 Q738 450 724 456 Q710 446 696 456 Q688 466 678 462 Q668 454 660 470 Q654 486 646 498 Q642 504 638 498Z"
      />
      <path
        id="sP"
        d="M828 468 Q822 446 840 432 Q846 412 868 410 Q888 404 902 416 Q926 402 952 410 Q986 406 1008 430 Q1030 446 1038 476 Q1046 498 1038 520 Q1030 510 1024 516 Q1020 498 1010 500 Q1006 482 996 484 Q990 468 978 470 Q970 454 956 458 Q946 446 932 454 Q918 444 906 454 Q896 446 886 458 Q880 472 868 466 Q858 478 850 468 Q840 482 832 476Z"
      />
      <path
        id="sM"
        d="M1060 498 Q1054 472 1070 454 Q1080 434 1104 426 Q1124 414 1150 420 Q1166 422 1173 434 Q1184 420 1206 416 Q1236 410 1256 428 Q1278 442 1286 474 Q1292 490 1284 502 Q1276 494 1270 500 Q1264 486 1254 488 Q1246 472 1234 476 Q1226 462 1214 466 Q1204 456 1194 466 Q1186 476 1176 470 Q1170 482 1160 472 Q1154 458 1142 462 Q1132 452 1120 462 Q1110 476 1100 468 Q1092 482 1082 474 Q1074 490 1066 498Z"
      />
      <g id="sClumps">
        <path d="M648 498 q-4 14 2 22 q7 -6 5 -22z" />
        <path d="M1030 516 q-2 10 3 15 q5 -5 3 -15z" />
        <path d="M1272 498 q-3 8 1 14 q5 -5 3 -14z" />
      </g>
      <g id="snowLetterShapes">
        <use href="#sN" />
        <use href="#sP" />
        <use href="#sM" />
        <use href="#sClumps" />
      </g>
      <clipPath id="lettersClip">
        <use href="#sN" />
        <use href="#sP" />
        <use href="#sM" />
      </clipPath>
      <clipPath id="pCandyClip"><path d="M780 380 L1003 380 L895 740 L780 740Z" /></clipPath>
      <clipPath id="pGingerClip"><path d="M1003 380 L1100 380 L1100 740 L895 740Z" /></clipPath>

      <pattern
        id="candyStripes"
        width="28"
        height="28"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="28" height="28" fill="#fff" />
        <rect width="14" height="28" fill="#e0262d" />
      </pattern>

      <linearGradient
        id="gingerFill"
        gradientUnits="userSpaceOnUse"
        x1="840"
        y1="440"
        x2="1040"
        y2="600"
      >
        <stop offset="0" stop-color="#d9904a" />
        <stop offset=".5" stop-color="#b8692c" />
        <stop offset="1" stop-color="#8f4a1e" />
      </linearGradient>
      <path
        id="sXL"
        d="M1304 440 Q1306 428 1322 428 L1346 434 Q1340 446 1332 452 Q1322 462 1312 456 Q1302 450 1304 440Z"
      />
      <path
        id="sXV"
        d="M1392 472 Q1384 458 1378 448 L1432 448 Q1426 460 1416 472 Q1404 480 1392 472Z"
      />
      <g id="snowX">
        <use href="#sXL" />
        <use href="#sXV" />
      </g>
      <path
        id="hatBodyP"
        d="M1318 408 Q1326 366 1384 340 Q1440 312 1496 318 Q1556 328 1574 396 Q1582 436 1568 486 Q1540 484 1506 478 Q1478 470 1456 454 Q1430 438 1402 430 Q1372 423 1344 416 Q1318 414 1318 408Z"
      />
      <clipPath id="hatBodyClip"><use href="#hatBodyP" /></clipPath>
      <path
        id="hatTrimP"
        d="M1300 405 Q1300 380 1340 378 Q1390 360 1440 392 Q1500 420 1522 475 Q1520 490 1500 492 Q1470 478 1450 460 Q1400 440 1330 430 Q1300 425 1300 405Z"
      />
      <path
        id="hatFurDots"
        d="M1303 414a13 13 0 1 0 26 0a13 13 0 1 0 -26 0ZM1332 424a12 12 0 1 0 24 0a12 12 0 1 0 -24 0ZM1360 431a12 12 0 1 0 24 0a12 12 0 1 0 -24 0ZM1390 438a12 12 0 1 0 24 0a12 12 0 1 0 -24 0ZM1418 446a12 12 0 1 0 24 0a12 12 0 1 0 -24 0ZM1446 462a12 12 0 1 0 24 0a12 12 0 1 0 -24 0ZM1466 474a12 12 0 1 0 24 0a12 12 0 1 0 -24 0ZM1487 484a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z"
      />
      <g id="hatFurShapes">
        <use href="#hatTrimP" />
        <use href="#hatFurDots" />
      </g>
      <clipPath id="hatFurClip">
        <use href="#hatTrimP" />
        <use href="#hatFurDots" />
      </clipPath>
      <path
        id="hatPomShapes"
        d="M1544 463a22 22 0 1 0 44 0a22 22 0 1 0 -44 0ZM1577.5 463a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0ZM1573.5 475a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0ZM1563.5 482a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0ZM1551.5 482a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0ZM1541.5 475a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0ZM1537.5 463a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0ZM1541.5 451a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0ZM1551.5 444a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0ZM1563.5 444a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0ZM1573.5 451a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0Z"
      />
      <clipPath id="hatPomClip"><use href="#hatPomShapes" /></clipPath>
      <g id="starTopper">
        <circle cx="938" cy="84" r="70" fill="url(#starGlow)" />
        <polygon
          points="938,40 948.6,69.4 979.8,70.4 955.1,89.6 963.9,119.6 938,102 912.1,119.6 920.9,89.6 896.2,70.4 927.4,69.4"
          fill="url(#starG)"
          stroke="#b97b16"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <polygon points="938,40 948.6,69.4 938,84 927.4,69.4" fill="#fff6c0" opacity=".6" />
        <polygon points="938,84 979.8,70.4 955.1,89.6" fill="#b97b16" opacity=".25" />
      </g>
      <g id="driftsBack">
        <path d="M-20 712 Q-8 692 24 688 Q52 674 86 688 Q104 692 112 712Z" />
        <path
          d="M92 706 Q96 690 120 686 Q140 664 176 668 Q206 656 236 672 Q264 668 280 686 Q300 690 306 706Z"
        />
        <path d="M330 706 Q340 692 366 690 Q390 676 420 684 Q448 676 470 690 Q500 692 512 706Z" />
        <path
          d="M530 706 Q542 690 570 688 Q596 668 636 676 Q668 664 700 680 Q730 676 748 692 Q768 698 772 706Z"
        />
        <path
          d="M1000 706 Q1012 692 1040 690 Q1066 672 1100 678 Q1132 666 1168 680 Q1200 682 1214 706Z"
        />
        <path
          d="M1236 706 Q1250 694 1280 692 Q1306 678 1340 686 Q1370 676 1400 690 Q1430 692 1442 706Z"
        />
        <path
          d="M1560 706 Q1572 692 1600 688 Q1628 668 1666 676 Q1700 664 1732 680 Q1766 684 1780 706Z"
        />
        <path d="M1770 712 Q1784 694 1816 690 Q1846 676 1880 688 Q1900 692 1910 712Z" />
        <path d="M-190 722 Q-176 704 -148 702 Q-122 688 -90 696 Q-66 696 -52 722Z" />
        <path d="M-80 716 Q-66 700 -40 698 Q-18 686 6 698 Q22 700 28 716Z" />
        <path d="M-330 722 Q-316 704 -288 702 Q-262 688 -230 696 Q-206 696 -192 722Z" />
        <path d="M1880 722 Q1892 704 1918 702 Q1944 690 1972 700 Q1992 704 1998 722Z" />
        <path d="M1930 716 Q1944 698 1972 696 Q2000 684 2030 694 Q2054 698 2066 716Z" />
        <path d="M2120 722 Q2134 704 2162 702 Q2188 690 2220 698 Q2244 698 2258 722Z" />
      </g>
      <g id="driftsFront">
        <path d="M-20 768 Q-10 746 18 742 Q44 728 78 736 Q104 740 118 756 L120 768Z" />
        <path
          d="M120 768 Q124 740 150 734 Q172 712 214 716 Q246 700 284 718 Q322 716 344 740 Q356 750 356 768Z"
        />
        <path d="M340 768 Q350 744 376 742 Q404 726 440 734 Q470 730 490 748 Q508 752 512 768Z" />
        <path
          d="M770 768 Q776 746 800 742 Q820 722 856 728 Q888 716 920 732 Q950 734 962 750 Q976 754 978 768Z"
        />
        <path
          d="M1490 768 Q1500 744 1530 740 Q1556 718 1596 726 Q1630 714 1668 730 Q1704 732 1722 752 Q1740 756 1744 768Z"
        />
        <path d="M1750 768 Q1760 746 1790 742 Q1818 728 1850 736 Q1884 738 1906 756 V768Z" />
        <path d="M-330 768 Q-318 746 -290 742 Q-262 728 -228 736 Q-200 740 -184 756 L-180 768Z" />
        <path d="M-190 768 Q-180 748 -152 744 Q-126 732 -92 740 Q-64 744 -50 758 L-48 768Z" />
        <path d="M1900 768 Q1914 746 1946 742 Q1976 726 2016 734 Q2048 738 2066 756 L2070 768Z" />
        <path d="M2060 768 Q2074 746 2106 742 Q2136 728 2176 736 Q2208 740 2226 758 L2230 768Z" />
      </g>
      <linearGradient id="ribGoldG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#a86d12" />
        <stop offset=".22" stop-color="#ffe88a" />
        <stop offset=".5" stop-color="#f2b02a" />
        <stop offset=".8" stop-color="#d28f1c" />
        <stop offset="1" stop-color="#8a5610" />
      </linearGradient>
      <linearGradient id="ribRedG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#7a0912" />
        <stop offset=".22" stop-color="#ff6e68" />
        <stop offset=".5" stop-color="#d4202a" />
        <stop offset=".8" stop-color="#b8141e" />
        <stop offset="1" stop-color="#6e0810" />
      </linearGradient>
      <linearGradient id="boxSideG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#fff" stop-opacity=".22" />
        <stop offset=".12" stop-color="#fff" stop-opacity="0" />
        <stop offset=".62" stop-color="#000" stop-opacity="0" />
        <stop offset="1" stop-color="#000" stop-opacity=".38" />
      </linearGradient>
      <linearGradient id="boxDownG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#000" stop-opacity="0" />
        <stop offset=".6" stop-color="#000" stop-opacity="0" />
        <stop offset="1" stop-color="#000" stop-opacity=".3" />
      </linearGradient>
      <linearGradient id="lidShadeG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".24" />
        <stop offset=".35" stop-color="#fff" stop-opacity="0" />
        <stop offset=".75" stop-color="#000" stop-opacity="0" />
        <stop offset="1" stop-color="#000" stop-opacity=".3" />
      </linearGradient>
      <linearGradient id="lidDropG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#000" stop-opacity=".45" />
        <stop offset="1" stop-color="#000" stop-opacity="0" />
      </linearGradient>
      <pattern id="pDots" width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="6" cy="6" r="2.4" fill="#fff" opacity=".6" />
        <circle cx="18" cy="18" r="2.4" fill="#fff" opacity=".6" />
        <circle cx="18" cy="6" r="1.1" fill="#ffd6d2" opacity=".6" />
        <circle cx="6" cy="18" r="1.1" fill="#ffd6d2" opacity=".6" />
      </pattern>
      <pattern
        id="pStripe"
        width="14"
        height="14"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(40)"
      >
        <rect width="5" height="14" fill="#fff" opacity=".2" />
        <rect x="5" width="1.2" height="14" fill="#000" opacity=".12" />
      </pattern>
      <pattern
        id="pStarO"
        width="28"
        height="28"
        patternUnits="userSpaceOnUse"
        patternTransform="scale(.909 .7407)"
      >
        <path
          d="M7 3 V11 M3 7 H11"
          stroke="#fff"
          stroke-width="1.6"
          stroke-linecap="round"
          opacity=".5"
          fill="none"
        />
        <path
          d="M21 17 V25 M17 21 H25"
          stroke="#fff"
          stroke-width="1.6"
          stroke-linecap="round"
          opacity=".5"
          fill="none"
        />
        <circle cx="21" cy="6" r="1.6" fill="#fff3c0" opacity=".65" />
        <circle cx="7" cy="21" r="1.6" fill="#fff3c0" opacity=".65" />
      </pattern>
      <pattern id="pGing" width="20" height="20" patternUnits="userSpaceOnUse">
        <rect width="10" height="20" fill="#fff" opacity=".14" />
        <rect width="20" height="10" fill="#fff" opacity=".14" />
      </pattern>
      <rect id="bodyBase" x="-52" y="0" width="104" height="118" rx="5" />
      <rect id="lidBase" x="-58" y="-4" width="116" height="30" rx="5" />
      <g id="giftFX">
        <use href="#bodyBase" fill="url(#boxSideG)" />
        <use href="#bodyBase" fill="url(#boxDownG)" />
        <rect x="-52" y="26" width="104" height="22" fill="url(#lidDropG)" />
        <path
          d="M-50.8 28 V114"
          stroke="#fff"
          stroke-opacity=".28"
          stroke-width="1.2"
          stroke-linecap="round"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M50.8 28 V114"
          stroke="#000"
          stroke-opacity=".3"
          stroke-width="1.2"
          stroke-linecap="round"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M-48 116.8 H48"
          stroke="#000"
          stroke-opacity=".28"
          stroke-width="1.2"
          stroke-linecap="round"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <rect
          x="-52"
          y="0"
          width="104"
          height="118"
          rx="5"
          fill="none"
          stroke="#000"
          stroke-opacity=".28"
          stroke-width="1.2"
          vector-effect="non-scaling-stroke"
        />
      </g>
      <g id="lidFX">
        <use href="#lidBase" fill="url(#boxSideG)" />
        <use href="#lidBase" fill="url(#lidShadeG)" />
        <path
          d="M-55 -1.5 H55"
          stroke="#fff"
          stroke-opacity=".5"
          stroke-width="1.6"
          stroke-linecap="round"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M-56 22.4 H56"
          stroke="#000"
          stroke-opacity=".3"
          stroke-width="2.2"
          stroke-linecap="round"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M-56 25.4 H56"
          stroke="#000"
          stroke-opacity=".35"
          stroke-width="1"
          stroke-linecap="round"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <rect
          x="-58"
          y="-4"
          width="116"
          height="30"
          rx="5"
          fill="none"
          stroke="#000"
          stroke-opacity=".3"
          stroke-width="1.2"
          vector-effect="non-scaling-stroke"
        />
      </g>
      <g id="ribBodyGold">
        <rect x="-11" y="26" width="22" height="92" fill="url(#ribGoldG)" />
        <rect x="-11" y="26" width="22" height="18" fill="url(#lidDropG)" />
        <path
          d="M-11 26 V118 M11 26 V118"
          stroke="#7a4c0c"
          stroke-opacity=".55"
          stroke-width="1"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M-5.5 32 V114"
          stroke="#fff"
          stroke-opacity=".5"
          stroke-width="1.6"
          stroke-linecap="round"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M6.5 32 V114"
          stroke="#7a4c0c"
          stroke-opacity=".25"
          stroke-width="1"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
      </g>
      <g id="ribBodyRed">
        <rect x="-11" y="26" width="22" height="92" fill="url(#ribRedG)" />
        <rect x="-11" y="26" width="22" height="18" fill="url(#lidDropG)" />
        <path
          d="M-11 26 V118 M11 26 V118"
          stroke="#4a050c"
          stroke-opacity=".6"
          stroke-width="1"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M-5.5 32 V114"
          stroke="#fff"
          stroke-opacity=".45"
          stroke-width="1.6"
          stroke-linecap="round"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M6.5 32 V114"
          stroke="#4a050c"
          stroke-opacity=".3"
          stroke-width="1"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
      </g>
      <g id="ribLidGold">
        <rect x="-11" y="-4" width="22" height="30" fill="url(#ribGoldG)" />
        <path
          d="M-11 -4 V26 M11 -4 V26"
          stroke="#7a4c0c"
          stroke-opacity=".55"
          stroke-width="1"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M-5.5 -1 V22"
          stroke="#fff"
          stroke-opacity=".5"
          stroke-width="1.6"
          stroke-linecap="round"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <rect x="-11" y="22.4" width="22" height="3.6" fill="#000" opacity=".3" />
      </g>
      <g id="ribLidRed">
        <rect x="-11" y="-4" width="22" height="30" fill="url(#ribRedG)" />
        <path
          d="M-11 -4 V26 M11 -4 V26"
          stroke="#4a050c"
          stroke-opacity=".6"
          stroke-width="1"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M-5.5 -1 V22"
          stroke="#fff"
          stroke-opacity=".45"
          stroke-width="1.6"
          stroke-linecap="round"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <rect x="-11" y="22.4" width="22" height="3.6" fill="#000" opacity=".3" />
      </g>
      <g id="bowTail">
        <path d="M2 -2 L39.6 29.2 L32 31 L32.4 38.8 L-3 5Z" />
        <path
          d="M3 0 L35 30"
          fill="none"
          stroke="#000"
          stroke-opacity=".22"
          stroke-width="1.2"
          stroke-linecap="round"
        />
        <path
          d="M4 -2 L38 27.5"
          fill="none"
          stroke="#fff"
          stroke-opacity=".4"
          stroke-width="1.4"
          stroke-linecap="round"
        />
        <path
          d="M-2 6 L31.5 38"
          fill="none"
          stroke="#000"
          stroke-opacity=".25"
          stroke-width="1.2"
          stroke-linecap="round"
        />
      </g>
      <g id="bowHalf">
        <path d="M-1 -3 C-8 -30 -26 -50 -33 -38 C-38 -28 -14 -10 -1 -3Z" />
        <path
          d="M-3 -3 C-8 -22 -26 -38 -30 -32 C-32 -26 -14 -12 -3 -3Z"
          fill="#000"
          fill-opacity=".28"
          stroke="none"
        />
        <path d="M0 0 C-12 -40 -62 -44 -57 -10 C-53 9 -16 9 0 0Z" />
        <path
          d="M-4 -2 C-14 -26 -48 -28 -46 -12 C-45 -1 -20 3 -4 -2Z"
          fill="#000"
          fill-opacity=".3"
          stroke="none"
        />
        <path
          d="M-8 -3 C-20 -16 -36 -18 -45 -12"
          fill="none"
          stroke="#000"
          stroke-opacity=".25"
          stroke-width="1.2"
          stroke-linecap="round"
        />
        <path
          d="M-15 -26 C-30 -35 -49 -32 -54 -19"
          fill="none"
          stroke="#fff"
          stroke-opacity=".55"
          stroke-width="2.2"
          stroke-linecap="round"
        />
        <path
          d="M-14 3 C-30 7 -48 4 -54 -5"
          fill="none"
          stroke="#000"
          stroke-opacity=".22"
          stroke-width="1.6"
          stroke-linecap="round"
        />
      </g>
      <g id="bowKnot">
        <ellipse cx="0" cy="-2" rx="11" ry="10" />
        <path
          d="M-9 -2 Q0 4 9 -2"
          fill="none"
          stroke="#000"
          stroke-opacity=".25"
          stroke-width="1.4"
          stroke-linecap="round"
        />
        <path
          d="M7 -8 Q10 -2 6 4"
          fill="none"
          stroke="#000"
          stroke-opacity=".28"
          stroke-width="1.2"
          stroke-linecap="round"
        />
        <ellipse
          cx="-3.5"
          cy="-6"
          rx="4.5"
          ry="3"
          fill="#fff"
          fill-opacity=".6"
          stroke="none"
          transform="rotate(-25 -3.5 -6)"
        />
      </g>
      <g id="bowShape" stroke-linejoin="round">
        <use href="#bowTail" transform="rotate(-6)" />
        <use href="#bowTail" transform="scale(-1 1) rotate(14)" />
        <use href="#bowHalf" />
        <use href="#bowHalf" transform="scale(-1 1)" />
        <use href="#bowKnot" />
      </g>
      <path id="tagP" d="M-8 -6 H8 L13 -1 V23 Q13 26 10 26 H-10 Q-13 26 -13 23 V-1Z" />
      <g id="giftTag">
        <use href="#tagP" fill="#000" opacity=".28" transform="translate(1.6 2.2)" />
        <use href="#tagP" fill="#f8f0e0" stroke="#b99c6c" stroke-width="1.2" />
        <circle r="4.2" fill="#e8d7b0" stroke="#b99c6c" stroke-width="1" />
        <circle r="2" fill="#2b1d10" />
        <path d="M0 14 C-7 8 -3 4 0 8 C3 4 7 8 0 14Z" fill="#c8202b" />
        <path
          d="M-8 19.5 H8 M-6 23 H6"
          stroke="#b99c6c"
          stroke-width="1.1"
          stroke-linecap="round"
          fill="none"
        />
      </g>
      <path
        id="capGL"
        d="M-62 8 Q-65 -6 -53 -10 Q-48 -24 -32 -19 Q-20 -28 -8 -17 L8 -17 Q20 -30 34 -21 Q48 -22 52 -9 Q66 -6 62 8 Q57 2 53 10 Q47 0 40 8 Q33 -3 25 8 L-25 8 Q-31 -2 -37 9 Q-45 -1 -51 9 Q-58 2 -62 8Z"
      />
      <path
        id="capGLg"
        d="M-60 6 Q-62 -8 -48 -10 Q-40 -22 -24 -16 Q-12 -22 -2 -14 L2 -14 Q14 -24 26 -16 Q40 -18 46 -8 Q60 -8 60 6 Q54 0 48 8 Q40 -2 32 6 L-34 6 Q-42 -2 -48 8 Q-55 0 -60 6Z"
      />
      <path
        id="capGR"
        d="M-70 8 Q-72 -8 -58 -12 Q-50 -26 -34 -20 Q-22 -30 -8 -18 L8 -18 Q22 -26 34 -18 Q50 -24 58 -10 Q74 -8 70 8 Q64 0 58 10 Q50 -2 42 8 Q34 -2 26 8 L-30 8 Q-38 0 -46 10 Q-54 0 -62 10 Q-68 4 -70 8Z"
      />
      <path
        id="capGRg"
        d="M-56 6 Q-58 -8 -44 -10 Q-34 -20 -22 -14 Q-12 -22 0 -12 Q12 -22 24 -14 Q38 -16 44 -6 Q58 -6 56 6 Q50 0 44 8 Q36 -2 28 7 L-30 7 Q-38 -1 -44 8 Q-51 0 -56 6Z"
      />
      <linearGradient id="wood" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6e4829" />
        <stop offset=".5" stop-color="#4d3120" />
        <stop offset="1" stop-color="#35200f" />
      </linearGradient>
      <linearGradient id="woodSill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#9a6a40" />
        <stop offset="1" stop-color="#6a4426" />
      </linearGradient>
      <linearGradient id="woodFront" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#47301a" />
        <stop offset="1" stop-color="#25160b" />
      </linearGradient>
      <radialGradient id="winVig" cx=".5" cy=".5" r=".72">
        <stop offset=".55" stop-color="#000" stop-opacity="0" />
        <stop offset="1" stop-color="#000" stop-opacity=".6" />
      </radialGradient>
      <linearGradient id="winTopG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#000" stop-opacity=".55" />
        <stop offset="1" stop-color="#000" stop-opacity="0" />
      </linearGradient>
      <linearGradient id="winSideLG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#000" stop-opacity=".45" />
        <stop offset="1" stop-color="#000" stop-opacity="0" />
      </linearGradient>
      <linearGradient id="winSideRG" x1="1" y1="0" x2="0" y2="0">
        <stop offset="0" stop-color="#000" stop-opacity=".45" />
        <stop offset="1" stop-color="#000" stop-opacity="0" />
      </linearGradient>
      <radialGradient id="frost">
        <stop offset="0" stop-color="#cfe2ff" stop-opacity=".16" />
        <stop offset="1" stop-color="#cfe2ff" stop-opacity="0" />
      </radialGradient>
      <clipPath id="paneClip"><rect x="0" y="0" width="1881" height="836" /></clipPath>
      <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#01030a" />
        <stop offset=".4" stop-color="#050f28" />
        <stop offset=".72" stop-color="#0b2646" />
        <stop offset="1" stop-color="#17476a" />
      </linearGradient>
      <radialGradient id="horizonGlow" cx=".5" cy=".5" r=".5">
        <stop offset="0" stop-color="#5db4d6" stop-opacity=".38" />
        <stop offset=".55" stop-color="#3a86b0" stop-opacity=".14" />
        <stop offset="1" stop-color="#3a86b0" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="moonGlow" cx=".5" cy=".5" r=".5">
        <stop offset="0" stop-color="#c4d9ff" stop-opacity=".4" />
        <stop offset=".35" stop-color="#9fbdf0" stop-opacity=".14" />
        <stop offset="1" stop-color="#9fbdf0" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="hillFarG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3b668f" />
        <stop offset=".35" stop-color="#1f4468" />
        <stop offset="1" stop-color="#112a48" />
      </linearGradient>
      <linearGradient id="hillNearG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#5384ae" />
        <stop offset=".5" stop-color="#2d557b" />
        <stop offset="1" stop-color="#183656" />
      </linearGradient>
      <linearGradient id="hazeG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#6aa4cc" stop-opacity="0" />
        <stop offset=".55" stop-color="#6aa4cc" stop-opacity=".3" />
        <stop offset="1" stop-color="#6aa4cc" stop-opacity="0" />
      </linearGradient>
      <linearGradient id="fogG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#cfe2ff" stop-opacity="0" />
        <stop offset="1" stop-color="#cfe2ff" stop-opacity=".16" />
      </linearGradient>
      <radialGradient id="warmG" cx=".5" cy=".5" r=".5">
        <stop offset="0" stop-color="#ffb35a" stop-opacity=".5" />
        <stop offset=".6" stop-color="#ff9a3a" stop-opacity=".18" />
        <stop offset="1" stop-color="#ff9a3a" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="mtnFarG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#2f5a8a" />
        <stop offset=".55" stop-color="#1b3d64" />
        <stop offset="1" stop-color="#10284a" />
      </linearGradient>
      <linearGradient id="mtnMidG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#27496f" />
        <stop offset="1" stop-color="#12294a" />
      </linearGradient>
      <linearGradient id="shootG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#fff" stop-opacity="0" />
        <stop offset="1" stop-color="#fff" stop-opacity=".95" />
      </linearGradient>
      <path id="twinkle" d="M0 -7 L1.4 -1.4 L7 0 L1.4 1.4 L0 7 L-1.4 1.4 L-7 0 L-1.4 -1.4Z" />
      <path
        id="miniTree"
        d="M0 -44 L9 -26 L4 -26 L13 -9 L6 -9 L16 8 L-16 8 L-6 -9 L-13 -9 L-4 -26 L-9 -26Z"
      />
      <g id="miniTreeS">
        <use href="#miniTree" />
        <g fill="#d6e6fb" opacity=".5">
          <path d="M0 -44 L5.5 -33.5 L2.5 -35 L0 -31 L-2.5 -35 L-5.5 -33.5Z" />
          <path
            d="M-4 -26 L-8 -18 L-4.5 -19.5 L-2 -16.5 L0 -19.5 L2 -16.5 L4.5 -19.5 L8 -18 L4 -26Z"
          />
          <path d="M-6 -9 L-11 0 L-7 -1.5 L-3.5 2 L0 -1.5 L3.5 2 L7 -1.5 L11 0 L6 -9Z" />
        </g>
      </g>
      <g id="farRow">
        <use href="#miniTree" transform="translate(8 0) scale(.6)" />
        <use href="#miniTree" transform="translate(30 -3) scale(.8)" />
        <use href="#miniTree" transform="translate(52 2) scale(.55)" />
        <use href="#miniTree" transform="translate(78 -2) scale(.9)" />
        <use href="#miniTree" transform="translate(104 1) scale(.65)" />
        <use href="#miniTree" transform="translate(130 -4) scale(.75)" />
        <use href="#miniTree" transform="translate(158 2) scale(.5)" />
        <use href="#miniTree" transform="translate(184 -1) scale(.85)" />
        <use href="#miniTree" transform="translate(210 3) scale(.6)" />
        <use href="#miniTree" transform="translate(238 -3) scale(.8)" />
        <use href="#miniTree" transform="translate(262 1) scale(.55)" />
        <use href="#miniTree" transform="translate(290 -2) scale(.9)" />
        <use href="#miniTree" transform="translate(318 2) scale(.65)" />
        <use href="#miniTree" transform="translate(344 -3) scale(.75)" />
        <use href="#miniTree" transform="translate(372 1) scale(.6)" />
        <use href="#miniTree" transform="translate(396 -1) scale(.8)" />
      </g>
      <g id="farHouse">
        <g fill="url(#softSmoke)">
          <ellipse cx="14" cy="-56" rx="7" ry="5.6" opacity=".4" />
          <ellipse cx="19" cy="-68" rx="9.8" ry="7" opacity=".3" />
          <ellipse cx="27" cy="-82" rx="12.6" ry="8.4" opacity=".2" />
        </g>
        <ellipse cx="0" cy="2" rx="40" ry="7" fill="#3a6a96" />
        <rect x="-22" y="-26" width="44" height="27" fill="#0b1a2e" />
        <rect x="10" y="-46" width="7" height="16" fill="#0b1a2e" />
        <path d="M-29 -26 L0 -48 L29 -26Z" fill="#0a1626" />
        <path d="M-29 -26 L0 -48 L29 -26 L23 -27 Q0 -40 -23 -27Z" fill="#d3e3f8" opacity=".9" />
        <rect x="9" y="-49" width="9" height="4" rx="1.5" fill="#d3e3f8" opacity=".9" />
        <circle cx="-10" cy="-12" r="20" fill="url(#bulbGlow)" />
        <circle cx="10" cy="-12" r="20" fill="url(#bulbGlow)" />
        <rect x="-14" y="-18" width="8" height="9" fill="#ffd25e" />
        <rect x="6" y="-18" width="8" height="9" fill="#ffd25e" />
        <path d="M-10 -18 V-9 M6 -13.5 H14" stroke="#7a4d12" stroke-width="1" opacity=".7" />
      </g>
      <g id="fence">
        <g fill="#0e1d33">
          <rect x="-2" y="-2" width="5" height="32" />
          <rect x="24" y="-2" width="5" height="32" />
          <rect x="50" y="-2" width="5" height="32" />
          <rect x="76" y="-2" width="5" height="32" />
          <rect x="102" y="-2" width="5" height="32" />
          <rect x="128" y="-2" width="5" height="32" />
          <rect x="154" y="-2" width="5" height="32" />
          <rect x="0" y="6" width="158" height="4" />
          <rect x="0" y="18" width="158" height="4" />
        </g>
        <path
          d="M0 5.5 H158 M0 17.5 H158"
          stroke="#e3eeff"
          stroke-width="1.6"
          opacity=".55"
          fill="none"
        />
        <g fill="#e3eeff" opacity=".92">
          <ellipse cx=".5" cy="-2" rx="4.5" ry="2.4" />
          <ellipse cx="26.5" cy="-2" rx="4.5" ry="2.4" />
          <ellipse cx="52.5" cy="-2" rx="4.5" ry="2.4" />
          <ellipse cx="78.5" cy="-2" rx="4.5" ry="2.4" />
          <ellipse cx="104.5" cy="-2" rx="4.5" ry="2.4" />
          <ellipse cx="130.5" cy="-2" rx="4.5" ry="2.4" />
          <ellipse cx="156.5" cy="-2" rx="4.5" ry="2.4" />
        </g>
      </g>
      <g id="lamp">
        <circle cx="0" cy="-76" r="52" fill="url(#bulbGlow)" />
        <rect x="-1.6" y="-72" width="3.2" height="72" fill="#0b1729" />
        <rect x="-5" y="-4" width="10" height="4" fill="#0b1729" />
        <rect x="-6" y="-84" width="12" height="13" rx="2" fill="#ffd96a" />
        <rect x="-6" y="-84" width="12" height="3" fill="#fff6c8" opacity=".6" />
        <path d="M-8 -84 L0 -92 L8 -84Z" fill="#0b1729" />
        <path
          d="M-7 -85.5 Q0 -90 7 -85.5"
          stroke="#e3eeff"
          stroke-width="2"
          fill="none"
          opacity=".85"
        />
      </g>
      <path
        id="frostFern"
        d="M0 0 L150 150 M30 30 L78 12 M30 30 L12 78 M60 60 L100 44 M60 60 L44 100 M90 90 L122 78 M90 90 L78 122 M120 120 L140 112 M120 120 L112 140 M52 52 L66 30 M52 52 L30 66 M82 82 L96 62 M82 82 L62 96"
      />
      <linearGradient id="mtnVFarG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#2a5588" />
        <stop offset="1" stop-color="#17355c" />
      </linearGradient>
      <linearGradient id="mistG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#7fa9d6" stop-opacity="0" />
        <stop offset="1" stop-color="#7fa9d6" stop-opacity=".16" />
      </linearGradient>
      <g id="foot">
        <ellipse cx="0" cy="0" rx="5" ry="2.6" fill="#1a3a5e" opacity=".6" />
        <ellipse cx="0" cy="-1" rx="4" ry="1.5" fill="#9fc0e6" opacity=".5" />
      </g>
      <path
        id="sprP"
        d="M0 0 L38 0 M5 0 L15 -10 M5 0 L15 10 M13 0 L24 -11 M13 0 L24 11 M22 0 L32 -10 M22 0 L32 10 M31 0 L40 -5 M31 0 L40 5"
      />
      <g id="spr" fill="none" stroke-linecap="round">
        <use href="#sprP" stroke="#0d2e1c" stroke-width="5.4" />
        <use href="#sprP" stroke="#2f7a4b" stroke-width="3.2" />
        <use
          href="#sprP"
          stroke="#7fcf96"
          stroke-width="1"
          stroke-opacity=".5"
          transform="translate(0 -.8)"
        />
      </g>
      <g id="segA">
        <use href="#spr" transform="translate(0 -5) rotate(-24)" />
        <use href="#spr" transform="translate(4 6) rotate(22)" />
        <use href="#spr" transform="translate(30 -7) rotate(14)" />
        <use href="#spr" transform="translate(36 5) rotate(-16)" />
        <use href="#spr" transform="translate(64 -4) rotate(-28)" />
        <use href="#spr" transform="translate(70 8) rotate(18)" />
        <use href="#spr" transform="translate(96 -8) rotate(10)" />
        <use href="#spr" transform="translate(104 3) rotate(-12)" />
        <use href="#spr" transform="translate(132 -6) rotate(-22)" />
        <use href="#spr" transform="translate(138 7) rotate(26)" />
        <use href="#spr" transform="translate(164 -3) rotate(16)" />
        <use href="#spr" transform="translate(172 6) rotate(-20)" />
        <use href="#spr" transform="translate(196 -7) rotate(-14)" />
        <use href="#spr" transform="translate(204 4) rotate(20)" />
        <use href="#spr" transform="translate(50 1) rotate(200)" />
        <use href="#spr" transform="translate(120 -2) rotate(196)" />
        <use href="#spr" transform="translate(186 2) rotate(164)" />
      </g>
      <g id="segB">
        <use href="#spr" transform="translate(0 6) rotate(18)" />
        <use href="#spr" transform="translate(6 -6) rotate(-20)" />
        <use href="#spr" transform="translate(26 -3) rotate(-26)" />
        <use href="#spr" transform="translate(32 8) rotate(12)" />
        <use href="#spr" transform="translate(58 -8) rotate(16)" />
        <use href="#spr" transform="translate(62 4) rotate(-24)" />
        <use href="#spr" transform="translate(90 7) rotate(24)" />
        <use href="#spr" transform="translate(94 -5) rotate(-10)" />
        <use href="#spr" transform="translate(120 -7) rotate(12)" />
        <use href="#spr" transform="translate(128 4) rotate(-18)" />
        <use href="#spr" transform="translate(152 8) rotate(20)" />
        <use href="#spr" transform="translate(158 -4) rotate(-28)" />
        <use href="#spr" transform="translate(184 -6) rotate(24)" />
        <use href="#spr" transform="translate(192 6) rotate(-14)" />
        <use href="#spr" transform="translate(210 -2) rotate(10)" />
        <use href="#spr" transform="translate(76 0) rotate(168)" />
        <use href="#spr" transform="translate(142 -1) rotate(194)" />
        <use href="#spr" transform="translate(206 3) rotate(170)" />
      </g>
      <g id="segT">
        <use href="#spr" transform="translate(0 -5) rotate(-22)" />
        <use href="#spr" transform="translate(4 5) rotate(20)" />
        <use href="#spr" transform="translate(28 -6) rotate(12) scale(.9)" />
        <use href="#spr" transform="translate(32 4) rotate(-14) scale(.9)" />
        <use href="#spr" transform="translate(52 -4) rotate(-20) scale(.75)" />
        <use href="#spr" transform="translate(56 4) rotate(18) scale(.75)" />
        <use href="#spr" transform="translate(72 -2) rotate(-10) scale(.6)" />
        <use href="#spr" transform="translate(76 2) rotate(10) scale(.6)" />
        <use href="#spr" transform="translate(88 0) scale(.5)" />
      </g>
      <g id="berry">
        <g fill="#c8202b" stroke="#6d0b14" stroke-width="1">
          <circle cx="-4" cy="2" r="4.4" />
          <circle cx="4.5" cy="1" r="4.4" />
          <circle cx="0" cy="-5" r="4.4" />
        </g>
        <g fill="#fff" opacity=".7">
          <circle cx="-5.3" cy=".6" r="1.2" />
          <circle cx="3.2" cy="-.4" r="1.2" />
          <circle cx="-1.2" cy="-6.4" r="1.2" />
        </g>
      </g>
      <g id="cone">
        <ellipse rx="11" ry="6.5" fill="#6b3f22" stroke="#2f1708" stroke-width="1.2" />
        <path
          d="M-7 -5 Q-3 0 -7 5 M-1.5 -6.3 Q2.5 0 -1.5 6.3 M4 -5.6 Q8 0 4 5.6"
          fill="none"
          stroke="#2f1708"
          stroke-width="1.2"
          stroke-linecap="round"
        />
        <path
          d="M-5.5 -4.5 Q-2 0 -5.5 4.5 M0 -5.6 Q4 0 0 5.6"
          fill="none"
          stroke="#b07b47"
          stroke-width="1"
          stroke-linecap="round"
          opacity=".8"
        />
      </g>
      <g id="gl">
        <circle r="11" fill="url(#bulbGlow)" />
        <circle r="3" fill="#fff6c8" stroke="#f1b43a" stroke-width="1" />
      </g>
      <radialGradient id="noseGlow" cx=".5" cy=".5" r=".5">
        <stop offset="0" stop-color="#ff4a3a" stop-opacity=".85" />
        <stop offset=".4" stop-color="#ff3d2e" stop-opacity=".35" />
        <stop offset="1" stop-color="#ff3d2e" stop-opacity="0" />
      </radialGradient>
      <g id="cane" fill="none" stroke-linecap="round">
        <path d="M0 0 V-40 Q0 -54 13 -54 Q26 -54 26 -43" stroke="#7a0a12" stroke-width="8" />
        <path d="M0 0 V-40 Q0 -54 13 -54 Q26 -54 26 -43" stroke="#ffffff" stroke-width="6.2" />
        <path
          d="M0 0 V-40 Q0 -54 13 -54 Q26 -54 26 -43"
          stroke="#e0262d"
          stroke-width="6.2"
          stroke-dasharray="5 6"
        />
        <path d="M-1.6 -2 V-40" stroke="#fff" stroke-width="1.2" stroke-opacity=".5" />
      </g>
      <g id="mistletoe">
        <path
          d="M0 0 Q-14 -6 -24 -18 Q-10 -20 0 0Z"
          fill="#6fae4a"
          stroke="#2f6a1f"
          stroke-width="1"
        />
        <path
          d="M0 0 Q14 -6 24 -18 Q10 -20 0 0Z"
          fill="#6fae4a"
          stroke="#2f6a1f"
          stroke-width="1"
        />
        <path d="M0 0 Q-16 8 -26 6 Q-14 -2 0 0Z" fill="#5a9c3c" stroke="#2f6a1f" stroke-width="1" />
        <path d="M0 0 Q16 8 26 6 Q14 -2 0 0Z" fill="#5a9c3c" stroke="#2f6a1f" stroke-width="1" />
        <g fill="#f6f3e8" stroke="#bdb59a" stroke-width=".8">
          <circle cx="-3.5" cy="5" r="4.6" />
          <circle cx="4" cy="6" r="4.6" />
          <circle cx="0" cy="11" r="4.6" />
        </g>
      </g>
      <linearGradient id="deerBody" gradientUnits="userSpaceOnUse" x1="0" y1="-50" x2="0" y2="14">
        <stop offset="0" stop-color="#b58a5a" />
        <stop offset=".5" stop-color="#8c5d39" />
        <stop offset="1" stop-color="#4c2c17" />
      </linearGradient>
      <linearGradient id="sleighRed" gradientUnits="userSpaceOnUse" x1="0" y1="-18" x2="0" y2="36">
        <stop offset="0" stop-color="#f2403f" />
        <stop offset=".55" stop-color="#c4121d" />
        <stop offset="1" stop-color="#7c0a14" />
      </linearGradient>
      <linearGradient id="coatG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#e5242b" />
        <stop offset=".6" stop-color="#c4121d" />
        <stop offset="1" stop-color="#8e0b14" />
      </linearGradient>
      <linearGradient id="sackG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#c79a62" />
        <stop offset=".6" stop-color="#9a6c3c" />
        <stop offset="1" stop-color="#6a4524" />
      </linearGradient>
      <linearGradient id="trailG2" gradientUnits="userSpaceOnUse" x1="-8" y1="0" x2="-175" y2="0">
        <stop offset="0" stop-color="#ffe9a8" stop-opacity=".85" />
        <stop offset="1" stop-color="#ffe9a8" stop-opacity="0" />
      </linearGradient>
      <g id="bell">
        <circle r="2.4" fill="url(#gold)" stroke="#8a5610" stroke-width=".5" />
        <path d="M-1.6 .8 H1.6" stroke="#5a3a0a" stroke-width=".5" />
        <circle cx="-.7" cy="-.8" r=".7" fill="#fff6c0" />
      </g>
      <g id="legsE" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <g stroke="#2e1a0d" stroke-width="4.2">
          <path d="M20 6 L25 18 L32 27" />
          <path d="M-16 6 L-24 19 L-33 27" />
        </g>
        <g stroke="#6a4326" stroke-width="4.6">
          <path d="M16 6 L28 14 L39 16" />
          <path d="M-20 6 L-31 15 L-43 14" />
        </g>
        <g fill="#140b05" stroke="none">
          <circle cx="32.5" cy="27.5" r="2.5" />
          <circle cx="-33.5" cy="27.5" r="2.5" />
          <circle cx="39.8" cy="16.2" r="2.5" />
          <circle cx="-43.8" cy="14" r="2.5" />
        </g>
      </g>
      <g id="legsT" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <g stroke="#2e1a0d" stroke-width="4.2">
          <path d="M20 6 L28 14 L22 21" />
          <path d="M-16 6 L-20 16 L-10 21" />
        </g>
        <g stroke="#6a4326" stroke-width="4.6">
          <path d="M16 6 L24 16 L16 22" />
          <path d="M-20 6 L-24 18 L-14 22" />
        </g>
        <g fill="#140b05" stroke="none">
          <circle cx="21.6" cy="21.4" r="2.5" />
          <circle cx="-9.6" cy="21.4" r="2.5" />
          <circle cx="15.6" cy="22.4" r="2.5" />
          <circle cx="-13.6" cy="22.4" r="2.5" />
        </g>
      </g>
      <path
        id="antNearP"
        d="M41 -49 C38 -58 38 -66 44 -74 M38.5 -58 L31 -62 M39 -64 L33 -72 M42 -70 L41 -80 M44 -74 L52 -77 M44 -74 L49 -83"
      />
      <path
        id="antFarP"
        d="M46 -49 C45 -58 47 -66 54 -73 M46 -57 L40 -63 M47 -63 L44 -72 M52 -70 L53 -80 M54 -73 L61 -74 M54 -73 L58 -82"
      />
      <g id="deerCore">
        <path d="M-33 -12 Q-37 -13 -36 -7 Q-33 -4 -27 -5Z" fill="#e8dcc4" />
        <use
          href="#antFarP"
          fill="none"
          stroke="#7d6a4c"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path d="M42 -50 L44 -61 L49 -49Z" fill="#3a2212" />
        <path
          d="M-27 -6 C-26 -17 -10 -20 3 -19 C17 -19 26 -15 27 -4 C27 7 20 13 8 13 C-6 14 -24 13 -27 4Z"
          fill="url(#deerBody)"
        />
        <path d="M-20 10 C-6 14 8 14 20 8 C10 6 -8 6 -20 10Z" fill="#e6d3b0" opacity=".5" />
        <path
          d="M12 -17 C20 -24 26 -32 30 -40 L45 -32 C41 -22 36 -8 30 4 L16 0Z"
          fill="url(#deerBody)"
        />
        <path
          d="M20 -8 C28 -4 32 0 30 6 C26 4 24 8 20 8 C22 4 20 0 20 -8Z"
          fill="#eadcc2"
          opacity=".9"
        />
        <path
          d="M-26 -9 C-24 -17 -9 -19.5 3 -18.5 C16 -18.5 25 -14.5 27 -6 M13 -18 C21 -25 27 -33 31 -41"
          fill="none"
          stroke="#b6cdf5"
          stroke-width="1"
          opacity=".55"
          stroke-linecap="round"
        />
        <path
          d="M-11 -19 L9 -19 L7 -7 L-9 -7Z"
          fill="url(#red)"
          stroke="#f2b02a"
          stroke-width=".8"
          stroke-linejoin="round"
        />
        <path
          d="M-1 -7 C1 0 1 6 -1 13"
          fill="none"
          stroke="#b01018"
          stroke-width="3"
          stroke-linecap="round"
        />
        <path
          d="M-1 -7 C1 0 1 6 -1 13"
          fill="none"
          stroke="#f2b02a"
          stroke-width=".6"
          stroke-linecap="round"
        />
        <path
          d="M14 -17 C24 -12 28 -2 26 8"
          fill="none"
          stroke="#b01018"
          stroke-width="3.4"
          stroke-linecap="round"
        />
        <path
          d="M14 -17 C24 -12 28 -2 26 8"
          fill="none"
          stroke="#f2b02a"
          stroke-width=".7"
          stroke-linecap="round"
        />
        <circle cx="25.5" cy="-1" r="1.5" fill="none" stroke="#f2b02a" stroke-width=".9" />
        <use href="#bell" transform="translate(26 8)" />
        <path
          d="M30 -42 C32 -50 42 -52 48 -48 C54 -45 62 -40 65 -37 C67 -35 66 -32 63 -32 C57 -31 52 -30 47 -30 C40 -30 33 -35 30 -42Z"
          fill="url(#deerBody)"
        />
        <path
          d="M30 -42 C32 -50 42 -52 48 -48 C54 -45 62 -40 65 -37"
          fill="none"
          stroke="#b6cdf5"
          stroke-width=".9"
          opacity=".5"
          stroke-linecap="round"
        />
        <ellipse cx="60.5" cy="-35" rx="4.8" ry="3.4" fill="#d9c2a0" opacity=".85" />
        <circle cx="64.2" cy="-36.2" r="2" fill="#1a1008" />
        <path
          d="M60 -32.6 Q62 -33 63.5 -33.6"
          fill="none"
          stroke="#3a2212"
          stroke-width=".6"
          stroke-linecap="round"
        />
        <circle cx="47" cy="-42" r="1.5" fill="#150c06" />
        <circle cx="46.5" cy="-42.6" r=".5" fill="#fff" />
        <path d="M36 -48 L29 -58 L43 -51Z" fill="#7a4f2f" />
        <path d="M36 -49 L32 -55 L40 -51Z" fill="#e6b9a0" opacity=".7" />
        <path
          d="M41 -49 L49 -44 L52 -31 M58 -38.5 L57 -31.5"
          fill="none"
          stroke="#b01018"
          stroke-width="1.3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="52.3" cy="-31" r="1" fill="none" stroke="#f2b02a" stroke-width=".7" />
        <use
          href="#antNearP"
          fill="none"
          stroke="#4a3520"
          stroke-width="3.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <use
          href="#antNearP"
          fill="none"
          stroke="#e0cfa8"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </g>
      <g id="deerA">
        <use href="#legsE" />
        <use href="#deerCore" />
      </g>
      <g id="deerB">
        <use href="#legsT" />
        <use href="#deerCore" />
      </g>
      <g id="sack">
        <circle cx="13" cy="-56" r="3.4" fill="url(#oLime)" />
        <rect x="4" y="-52" width="12" height="11" rx="1.5" fill="url(#gRed)" />
        <path d="M10 -52 V-41 M4 -46.5 H16" stroke="#f2b02a" stroke-width="1.6" />
        <path d="M10 -52 q-4 -4 -6 -1 q2 3 6 1 M10 -52 q4 -4 6 -1 q-2 3 -6 1" fill="#f2b02a" />
        <g transform="rotate(14 24 -40)">
          <rect x="19" y="-50" width="10" height="10" rx="1.5" fill="url(#gGreen)" />
          <path d="M24 -50 V-40 M19 -45 H29" stroke="#d4202a" stroke-width="1.5" />
        </g>
        <use href="#cane" transform="translate(31 -34) rotate(12) scale(.4)" />
        <path
          d="M-4 12 C-10 -8 -6 -26 6 -32 L26 -32 C38 -24 40 -4 32 12Z"
          fill="url(#sackG)"
          stroke="#5a3a1c"
          stroke-width=".8"
        />
        <path
          d="M2 -24 C-2 -12 0 0 4 10 M18 -26 C16 -10 20 2 22 10"
          fill="none"
          stroke="#5a3a1c"
          stroke-width=".7"
          opacity=".6"
        />
        <path
          d="M4 -33 C0 -38 6 -42 10 -37 C13 -43 20 -41 20 -36 C24 -41 31 -36 27 -32Z"
          fill="#a8774a"
          stroke="#5a3a1c"
          stroke-width=".7"
        />
        <path
          d="M5 -32 Q16 -28 27 -32"
          fill="none"
          stroke="#e0b94f"
          stroke-width="1.8"
          stroke-linecap="round"
        />
        <path
          d="M16 -29.5 L14 -23 M16 -29.5 L18 -23"
          fill="none"
          stroke="#e0b94f"
          stroke-width="1.1"
          stroke-linecap="round"
        />
      </g>
      <g id="santa">
        <path d="M34 14 C32 -2 36 -22 50 -27 C62 -30 72 -20 73 -4 L73 14Z" fill="url(#coatG)" />
        <path
          d="M64 -26 C71 -21 74 -10 73 14 L65 14 C67 -2 67 -16 64 -26Z"
          fill="#000"
          opacity=".2"
        />
        <path
          d="M68 -20 C73 -12 74 0 73 14"
          fill="none"
          stroke="#fff"
          stroke-width="3.2"
          stroke-linecap="round"
        />
        <circle cx="69.5" cy="-13" r="1" fill="#f2b02a" />
        <circle cx="70.5" cy="-6" r="1" fill="#f2b02a" />
        <ellipse cx="56" cy="-25" rx="10" ry="4" fill="#fff" stroke="#cfdcf0" stroke-width=".5" />
        <rect x="34" y="1" width="39" height="5" fill="#15151b" />
        <rect
          x="62"
          y=".2"
          width="8"
          height="6.6"
          rx="1"
          fill="none"
          stroke="#f2b02a"
          stroke-width="1.4"
        />
        <path
          d="M52 -20 L66 -8 L82 -13"
          fill="none"
          stroke="#7e0a12"
          stroke-width="9.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M52 -20 L66 -8 L82 -13"
          fill="none"
          stroke="#c4121d"
          stroke-width="8"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M54 -21 L66 -10"
          fill="none"
          stroke="#f2574f"
          stroke-width="1.2"
          stroke-linecap="round"
          opacity=".6"
        />
        <circle cx="82" cy="-13" r="5.2" fill="#fff" stroke="#cfdcf0" stroke-width=".5" />
        <circle cx="87" cy="-13.5" r="3.6" fill="#1b1b22" />
        <path d="M49 -40 C46 -36 46 -30 49 -28 C50 -33 51 -36 52 -39Z" fill="#fff" />
        <circle cx="57" cy="-37" r="8.4" fill="#f1c9a5" />
        <circle cx="61" cy="-34.5" r="2.2" fill="#f08a80" opacity=".5" />
        <circle cx="63.4" cy="-37" r="2" fill="#ee9b8c" />
        <circle cx="60.6" cy="-40" r="1" fill="#1a1a1a" />
        <path
          d="M49.5 -37 C47 -26 50 -17 57 -15.5 C64 -17 67 -26 65 -34 C62 -30 54 -31 49.5 -37Z"
          fill="#fff"
          stroke="#cfdcf0"
          stroke-width=".5"
        />
        <path
          d="M57 -33 C59 -36 64.5 -35.5 66.5 -32.5 C63 -30.5 59 -30.5 57 -33Z"
          fill="#fff"
          stroke="#cfdcf0"
          stroke-width=".4"
        />
        <path
          d="M58.5 -42.2 Q60.8 -43 62.6 -41.8"
          fill="none"
          stroke="#fff"
          stroke-width="1.1"
          stroke-linecap="round"
        />
        <path
          d="M52 -57 C42 -66 28 -62 20 -50 C27 -54 36 -54 43 -50 C47 -48 50 -50 53 -52Z"
          fill="url(#sRed)"
        />
        <circle cx="19.5" cy="-49.5" r="4.2" fill="#fff" stroke="#cfdcf0" stroke-width=".5" />
        <path d="M48 -42 C47 -54 57 -61 66 -56 C70 -54 70 -48 68 -42Z" fill="url(#sRed)" />
        <path
          d="M64 -56 C69 -53 70 -48 68 -42 L63 -42 C65 -48 65 -52 64 -56Z"
          fill="#000"
          opacity=".15"
        />
        <rect
          x="46"
          y="-46"
          width="24"
          height="6.4"
          rx="3.2"
          fill="#fff"
          stroke="#cfdcf0"
          stroke-width=".5"
        />
      </g>
      <g id="sleigh">
        <g fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 47 V34 M56 47 V34 M98 47 V34" stroke="#6b410a" stroke-width="4" />
          <path d="M12 47 V34 M56 47 V34 M98 47 V34" stroke="#f2b02a" stroke-width="2.4" />
          <path
            d="M-14 33 C-12 45 -2 47 8 47 L104 47 C124 47 134 38 138 24 C140 16 133 12 128 16 M-14 33 C-17 27 -12 22 -8 26"
            stroke="#6b410a"
            stroke-width="5"
          />
          <path
            d="M-14 33 C-12 45 -2 47 8 47 L104 47 C124 47 134 38 138 24 C140 16 133 12 128 16 M-14 33 C-17 27 -12 22 -8 26"
            stroke="#f2b02a"
            stroke-width="3.2"
          />
          <path
            d="M-10 44 C-6 46 0 46 8 46 L104 46 C122 46 132 38 136 26"
            stroke="#fff0a0"
            stroke-width=".8"
            opacity=".8"
          />
        </g>
        <path
          d="M-8 -14 C-10 10 -2 33 18 35 L96 35 C116 35 128 20 128 0 C128 -8 126 -14 120 -18 C114 -22 106 -18 108 -12 C110 -8 116 -10 118 -6 C118 4 110 10 96 10 L12 10 C2 10 -4 2 -8 -14Z"
          fill="url(#sleighRed)"
          stroke="#5a0710"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
        <path
          d="M-8 -14 C-4 2 2 10 12 10 L96 10 C110 10 117 3 118 -6"
          fill="none"
          stroke="#f2b02a"
          stroke-width="2.4"
          stroke-linecap="round"
        />
        <path
          d="M-5 -8 C-5 12 1 27 16 31"
          fill="none"
          stroke="#ff9a92"
          stroke-width="1.4"
          stroke-linecap="round"
          opacity=".5"
        />
        <g fill="none" stroke="#f2b02a" stroke-width="1.8" stroke-linecap="round">
          <path d="M18 27 C26 17 42 21 38 28 C35 33 30 29 32 26" />
          <path d="M52 27 C60 17 76 21 72 28 C69 33 64 29 66 26" />
          <path d="M12 31 H100" stroke-width="1" opacity=".7" />
        </g>
        <circle cx="108" cy="-13" r="2.2" fill="url(#gold)" stroke="#8a5610" stroke-width=".5" />
        <path
          d="M110 16 C116 16 122 10 124 2"
          fill="none"
          stroke="#f2b02a"
          stroke-width="1.2"
          opacity=".8"
        />
      </g>
      <radialGradient id="lolRed" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#ffb0a8" />
        <stop offset=".5" stop-color="#e0262d" />
        <stop offset="1" stop-color="#8a0f1a" />
      </radialGradient>
      <radialGradient id="lolGreen" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#c4ffb0" />
        <stop offset=".5" stop-color="#2fbf6a" />
        <stop offset="1" stop-color="#0f6a35" />
      </radialGradient>
      <radialGradient id="lolPurple" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#e8c8ff" />
        <stop offset=".5" stop-color="#9b4fd8" />
        <stop offset="1" stop-color="#4e1a8a" />
      </radialGradient>
      <radialGradient id="lolOrange" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#ffd9a0" />
        <stop offset=".5" stop-color="#ff8a1f" />
        <stop offset="1" stop-color="#b04a08" />
      </radialGradient>
      <g id="lolly">
        <path
          d="M0 2 V-56"
          fill="none"
          stroke="#b9b4a4"
          stroke-width="4.4"
          stroke-linecap="round"
        />
        <path
          d="M-.4 2 V-56"
          fill="none"
          stroke="#faf8ef"
          stroke-width="2.8"
          stroke-linecap="round"
        />
        <circle cy="-74" r="18" />
        <path
          d="M0 -74 a3 3 0 0 1 6 0 a6 6 0 0 1 -12 0 a9 9 0 0 1 18 0 a12 12 0 0 1 -24 0 a15 15 0 0 1 30 0"
          fill="none"
          stroke="#fff"
          stroke-width="3.4"
          stroke-linecap="round"
          opacity=".85"
        />
        <circle cy="-74" r="18" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" />
        <ellipse
          cx="-7"
          cy="-82"
          rx="5.5"
          ry="3"
          fill="#fff"
          opacity=".6"
          transform="rotate(-35 -7 -82)"
        />
        <g
          transform="translate(0 -53)"
          fill="url(#gold)"
          stroke="#9a6414"
          stroke-width=".7"
          stroke-linejoin="round"
        >
          <path d="M0 1 L-6 10 L-2.5 9 L0 12Z M0 1 L6 10 L2.5 9 L0 12Z" />
          <path d="M0 0 C-8 -9 -15 -2 -10 3 C-6 6 -2 3 0 0Z" />
          <path d="M0 0 C8 -9 15 -2 10 3 C6 6 2 3 0 0Z" />
          <circle r="2.2" />
        </g>
      </g>
      <radialGradient id="moonShade" cx=".36" cy=".34" r=".8">
        <stop offset="0" stop-color="#ffffff" />
        <stop offset=".55" stop-color="#eef3fc" />
        <stop offset=".85" stop-color="#c3d2ea" />
        <stop offset="1" stop-color="#8fa5c8" />
      </radialGradient>
      <radialGradient id="moonTerm" cx=".3" cy=".3" r=".9">
        <stop offset=".55" stop-color="#0a1830" stop-opacity="0" />
        <stop offset="1" stop-color="#0a1830" stop-opacity=".45" />
      </radialGradient>
      <radialGradient id="craterG" cx=".35" cy=".35" r=".7">
        <stop offset="0" stop-color="#8a9cbc" stop-opacity=".55" />
        <stop offset=".7" stop-color="#9fb0cc" stop-opacity=".4" />
        <stop offset="1" stop-color="#c8d6ee" stop-opacity="0" />
      </radialGradient>
      <clipPath id="moonClip"><circle cx="1560" cy="130" r="57.5" /></clipPath>
      <g id="crater">
        <circle r="1" fill="url(#craterG)" />
        <path
          d="M-.75 -.6 A1 1 0 0 1 .6 -.8"
          fill="none"
          stroke="#6f84a8"
          stroke-opacity=".55"
          stroke-width="1.2"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M-.6 .8 A1 1 0 0 0 .8 .5"
          fill="none"
          stroke="#fff"
          stroke-opacity=".6"
          stroke-width="1"
          vector-effect="non-scaling-stroke"
        />
      </g>
      <g id="cloud">
        <g fill="url(#softD)">
          <ellipse rx="150" ry="20" />
          <ellipse cx="-62" cy="-12" rx="72" ry="20" />
          <ellipse cx="30" cy="-18" rx="84" ry="24" />
          <ellipse cx="100" cy="-6" rx="58" ry="15" />
        </g>
        <ellipse cx="22" cy="-28" rx="78" ry="9" fill="url(#softB)" opacity=".55" />
        <ellipse cx="-60" cy="-22" rx="46" ry="6" fill="url(#softB)" opacity=".4" />
      </g>
      <radialGradient id="wbRed" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#ff9a90" />
        <stop offset=".45" stop-color="#d4202a" />
        <stop offset="1" stop-color="#6e0910" />
      </radialGradient>
      <radialGradient id="wbGold" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#fff3b8" />
        <stop offset=".45" stop-color="#e0b94f" />
        <stop offset="1" stop-color="#8a5a14" />
      </radialGradient>
      <radialGradient id="wbBlue" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#cfe8ff" />
        <stop offset=".45" stop-color="#3f7fd0" />
        <stop offset="1" stop-color="#16346e" />
      </radialGradient>
      <radialGradient id="wbSilver" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#ffffff" />
        <stop offset=".45" stop-color="#c9d6ea" />
        <stop offset="1" stop-color="#6f84a8" />
      </radialGradient>
      <radialGradient id="wGlow">
        <stop offset="0" stop-color="#ffd98a" stop-opacity=".85" />
        <stop offset="1" stop-color="#ffd98a" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="hollyG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#46a85a" />
        <stop offset="1" stop-color="#14502a" />
      </linearGradient>

      <g id="wbauble">
        <path d="M0 -13 V-9" stroke="#c9a23c" stroke-width="1.2" fill="none" />
        <rect x="-3" y="-14" width="6" height="5" rx="1.2" fill="#d9b24a" />
        <circle r="10" />
        <ellipse
          cx="-3.5"
          cy="-3.5"
          rx="3"
          ry="2"
          fill="#fff"
          opacity=".55"
          transform="rotate(-35 -3.5 -3.5)"
        />
        <path d="M-9 2 Q0 7 9 2" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.2" />
      </g>
      <g id="hLeaf">
        <path
          d="M0 0 Q3 -5 7 -5 L9 -9 Q13 -7 14 -5 L19 -6 Q20 -3 22 -2 L28 0 L22 2 Q20 3 19 6 L14 5 Q13 7 9 9 L7 5 Q3 5 0 0Z"
          fill="url(#hollyG)"
          stroke="#0d3a1c"
          stroke-width=".8"
          stroke-linejoin="round"
        />
        <path d="M1 0 H25" stroke="#0d3a1c" stroke-width=".9" stroke-linecap="round" opacity=".7" />
        <path
          d="M4 -2 Q11 -4 20 -3"
          fill="none"
          stroke="#9be8ac"
          stroke-width=".8"
          opacity=".45"
          stroke-linecap="round"
        />
      </g>
      <g id="wholly">
        <use href="#hLeaf" transform="rotate(-155)" />
        <use href="#hLeaf" transform="rotate(-25)" />
        <use href="#hLeaf" transform="rotate(95) scale(.85)" />
        <circle cx="-2.5" cy="-1.5" r="4.4" fill="url(#wbRed)" />
        <circle cx="3.5" cy="1" r="4.4" fill="url(#wbRed)" />
        <circle cx="-.5" cy="5" r="4.2" fill="url(#wbRed)" />
        <circle cx="-3.7" cy="-3" r="1.2" fill="#fff" opacity=".8" />
        <circle cx="2.3" cy="-.4" r="1.2" fill="#fff" opacity=".8" />
        <circle cx="-1.6" cy="3.6" r="1.1" fill="#fff" opacity=".8" />
      </g>
      <g id="wneedle" fill="none" stroke-linecap="round">
        <path d="M0 0 H62" stroke="#2a4a28" stroke-width="2.6" />
        <path
          d="M6 0 l8 -9 M6 0 l8 9 M14 0 l8 -9 M14 0 l8 9 M22 0 l8 -10 M22 0 l8 10 M30 0 l8 -10 M30 0 l8 10 M38 0 l8 -9 M38 0 l8 9 M46 0 l8 -8 M46 0 l8 8 M54 0 l6 -6 M54 0 l6 6"
          stroke="#1f6b38"
          stroke-width="2.2"
        />
        <path
          d="M6 -1 l8 -8 M14 -1 l8 -8 M22 -1 l8 -9 M30 -1 l8 -9 M38 -1 l8 -8 M46 -1 l8 -7"
          stroke="#5fb878"
          stroke-width="1"
          opacity=".6"
        />
      </g>
      <g id="wlight">
        <circle r="9" fill="url(#wGlow)" />
        <circle r="2.8" fill="#ffe7a8" />
        <circle cx="-.8" cy="-.8" r="1" fill="#fff" />
      </g>
      <g id="wsnow" fill="url(#snowG)" stroke="#c4d8f3" stroke-width="1">
        <ellipse cx="0" cy="0" rx="16" ry="4.5" />
        <ellipse cx="11" cy="-2.5" rx="9" ry="3.4" />
        <ellipse cx="-10" cy="-2" rx="8" ry="3" />
      </g>
      <g id="wbow">
        <path
          d="M-8 6 L-42 66 L-24 60 L-18 82 L6 12Z"
          fill="url(#red)"
          stroke="#6e0910"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <path
          d="M8 6 L42 68 L24 62 L18 84 L-6 12Z"
          fill="url(#red)"
          stroke="#6e0910"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <path
          d="M-4 -2 C-30 -48 -86 -46 -80 -16 C-76 6 -30 8 -4 -2Z"
          fill="url(#red)"
          stroke="#6e0910"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <path
          d="M4 -2 C30 -48 86 -46 80 -16 C76 6 30 8 4 -2Z"
          fill="url(#red)"
          stroke="#6e0910"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <path
          d="M-14 -14 Q-38 -32 -60 -28 M14 -14 Q38 -32 60 -28"
          fill="none"
          stroke="#ff9a92"
          stroke-width="2.2"
          opacity=".6"
          stroke-linecap="round"
        />
        <ellipse
          cx="0"
          cy="-1"
          rx="14"
          ry="12"
          fill="url(#red)"
          stroke="#6e0910"
          stroke-width="1.6"
        />
      </g>
    </defs>
    <g transform="scale(.042573) translate(140 140)">
      <g fill="#000" transform="translate(0 20)">
        <rect x="-10" y="0" width="1901" height="880" rx="26" opacity=".08" />
        <rect x="-25" y="-15" width="1931" height="910" rx="24" opacity=".10" />
        <rect x="-40" y="-30" width="1961" height="920" rx="20" opacity=".14" />
      </g>
      <g id="scene" clip-path="url(#paneClip)">
        <g id="outside">
          <rect x="0" y="0" width="1881" height="836" fill="url(#skyG)" />
          <g transform="rotate(18 940 300)">
            <ellipse cx="940" cy="300" rx="980" ry="105" fill="url(#softA)" opacity=".2" />
            <ellipse cx="940" cy="300" rx="760" ry="48" fill="url(#softB)" opacity=".18" />
            <ellipse cx="940" cy="300" rx="420" ry="20" fill="url(#softB)" opacity=".16" />
            <g fill="#e8f0ff">
              <circle cx="90" cy="300" r="1.1" opacity=".7" />
              <circle cx="140" cy="272" r=".9" opacity=".6" />
              <circle cx="190" cy="318" r="1.3" opacity=".8" />
              <circle cx="235" cy="290" r=".8" opacity=".5" />
              <circle cx="280" cy="262" r="1" opacity=".65" />
              <circle cx="330" cy="330" r="1.2" opacity=".75" />
              <circle cx="380" cy="300" r=".8" opacity=".5" />
              <circle cx="430" cy="276" r="1.4" opacity=".85" />
              <circle cx="480" cy="312" r=".9" opacity=".6" />
              <circle cx="540" cy="284" r="1" opacity=".7" />
              <circle cx="590" cy="336" r=".8" opacity=".5" />
              <circle cx="650" cy="268" r="1.2" opacity=".75" />
              <circle cx="700" cy="305" r=".9" opacity=".6" />
              <circle cx="760" cy="280" r="1.5" opacity=".9" />
              <circle cx="820" cy="325" r=".8" opacity=".5" />
              <circle cx="870" cy="292" r="1" opacity=".65" />
              <circle cx="1010" cy="330" r="1" opacity=".6" />
              <circle cx="1100" cy="272" r="1.2" opacity=".7" />
            </g>
          </g>
          <g fill="#eaf2ff" opacity=".9">
            <use href="#twinkle" transform="translate(110 130) scale(1.2)" />
            <use href="#twinkle" transform="translate(330 70) scale(.9)" />
            <use href="#twinkle" transform="translate(230 190) scale(.7)" />
            <use href="#twinkle" transform="translate(1400 60) scale(.9)" />
            <use href="#twinkle" transform="translate(1790 230) scale(.8)" />
          </g>
          <ellipse cx="940" cy="610" rx="1300" ry="250" fill="url(#horizonGlow)" />
          <g id="stars" fill="#dfe9ff">
            <circle cx="60" cy="60" r="1.4" opacity=".8" />
            <circle cx="130" cy="140" r="1" opacity=".6" />
            <circle cx="210" cy="40" r="1.8" opacity=".9" />
            <circle cx="290" cy="110" r="1" opacity=".5" />
            <circle cx="360" cy="60" r="1.2" opacity=".7" />
            <circle cx="440" cy="150" r="1" opacity=".5" />
            <circle cx="520" cy="40" r="1.6" opacity=".8" />
            <circle cx="600" cy="100" r="1" opacity=".6" />
            <circle cx="680" cy="60" r="1.3" opacity=".7" />
            <circle cx="740" cy="160" r="1" opacity=".5" />
            <circle cx="790" cy="40" r="1.2" opacity=".6" />
            <circle cx="860" cy="90" r="1.6" opacity=".8" />
            <circle cx="990" cy="50" r="1.2" opacity=".7" />
            <circle cx="1060" cy="120" r="1" opacity=".5" />
            <circle cx="1130" cy="40" r="1.8" opacity=".9" />
            <circle cx="1210" cy="100" r="1.2" opacity=".6" />
            <circle cx="1280" cy="60" r="1" opacity=".6" />
            <circle cx="1340" cy="150" r="1.4" opacity=".7" />
            <circle cx="1400" cy="50" r="1.2" opacity=".7" />
            <circle cx="1660" cy="70" r="1.5" opacity=".8" />
            <circle cx="1740" cy="140" r="1" opacity=".6" />
            <circle cx="1800" cy="50" r="1.8" opacity=".9" />
            <circle cx="1850" cy="120" r="1.2" opacity=".6" />
            <circle cx="90" cy="250" r="1.2" opacity=".6" />
            <circle cx="170" cy="300" r="1" opacity=".5" />
            <circle cx="250" cy="210" r="1.4" opacity=".7" />
            <circle cx="400" cy="260" r="1" opacity=".5" />
            <circle cx="570" cy="220" r="1.2" opacity=".6" />
            <circle cx="720" cy="240" r="1" opacity=".5" />
            <circle cx="820" cy="200" r="1.3" opacity=".7" />
            <circle cx="1050" cy="230" r="1" opacity=".5" />
            <circle cx="1140" cy="260" r="1.4" opacity=".7" />
            <circle cx="1360" cy="230" r="1" opacity=".5" />
            <circle cx="1700" cy="260" r="1.3" opacity=".7" />
            <circle cx="1820" cy="300" r="1" opacity=".5" />
            <circle cx="40" cy="380" r="1.3" opacity=".6" />
            <circle cx="320" cy="400" r="1" opacity=".5" />
            <circle cx="1240" cy="190" r="1" opacity=".5" />
            <circle cx="480" cy="330" r="1" opacity=".45" />
            <circle cx="1790" cy="410" r="1.1" opacity=".55" />
          </g>
          <g fill="#eaf2ff" opacity=".85">
            <use href="#twinkle" transform="translate(210 40) scale(1.1)" />
            <use href="#twinkle" transform="translate(1130 40)" />
            <use href="#twinkle" transform="translate(1800 50) scale(1.1)" />
            <use href="#twinkle" transform="translate(520 40) scale(.8)" />
            <use href="#twinkle" transform="translate(860 90) scale(.8)" />
            <use href="#twinkle" transform="translate(60 60) scale(.7)" />
            <use href="#twinkle" transform="translate(1660 70) scale(.8)" />
          </g>
          <g id="starBraces" fill="#eaf2ff" opacity=".9">
            <g id="braceL">
              <path
                d="M832 108.9 Q816.4 116.6 810.6 134.1 Q808.6 154.6 800.9 175 Q808.6 195.4 810.6 215.9 Q816.4 233.4 832 241.1"
                fill="none"
                stroke="#b9d0f5"
                stroke-opacity=".28"
                stroke-width="1.2"
                stroke-linecap="round"
              />
              <circle cx="832" cy="108.9" r="3.1" />
              <circle cx="816.4" cy="116.6" r="2.5" />
              <circle cx="810.6" cy="134.1" r="3.1" />
              <circle cx="808.6" cy="154.6" r="2.5" />
              <use href="#twinkle" transform="translate(800.9 175) scale(1.6)" />
              <circle cx="808.6" cy="195.4" r="2.5" />
              <circle cx="810.6" cy="215.9" r="3.1" />
              <circle cx="816.4" cy="233.4" r="2.5" />
              <circle cx="832" cy="241.1" r="3.1" />
            </g>
            <g id="braceR">
              <path
                d="M1046 108.9 Q1061.6 116.6 1067.4 134.1 Q1069.4 154.6 1077.1 175 Q1069.4 195.4 1067.4 215.9 Q1061.6 233.4 1046 241.1"
                fill="none"
                stroke="#b9d0f5"
                stroke-opacity=".28"
                stroke-width="1.2"
                stroke-linecap="round"
              />
              <circle cx="1046" cy="108.9" r="3.1" />
              <circle cx="1061.6" cy="116.6" r="2.5" />
              <circle cx="1067.4" cy="134.1" r="3.1" />
              <circle cx="1069.4" cy="154.6" r="2.5" />
              <use href="#twinkle" transform="translate(1077.1 175) scale(1.6)" />
              <circle cx="1069.4" cy="195.4" r="2.5" />
              <circle cx="1067.4" cy="215.9" r="3.1" />
              <circle cx="1061.6" cy="233.4" r="2.5" />
              <circle cx="1046" cy="241.1" r="3.1" />
            </g>
          </g>
          <path
            d="M300 168 L452 98"
            stroke="url(#shootG)"
            stroke-width="2.2"
            stroke-linecap="round"
            fill="none"
          />
          <circle cx="452" cy="98" r="2.2" fill="#fff" />
          <use href="#cloud" transform="translate(1400 196) scale(1.1)" opacity=".8" />
          <use href="#cloud" transform="translate(1730 150) scale(.8)" opacity=".7" />
          <use href="#cloud" transform="translate(500 222) scale(.8)" opacity=".7" />
          <circle cx="1560" cy="130" r="260" fill="url(#moonGlow)" />
          <circle cx="1560" cy="130" r="110" fill="url(#moonGlow)" />
          <circle
            cx="1560"
            cy="130"
            r="86"
            fill="none"
            stroke="#cfe0ff"
            stroke-opacity=".08"
            stroke-width="1.5"
          />
          <circle cx="1560" cy="130" r="57.5" fill="url(#moonShade)" />
          <g clip-path="url(#moonClip)">
            <g fill="#9db0cf">
              <path
                d="M1525 107.5 q10 -15 27.5 -10 q12.5 5 7.5 17.5 q-7.5 12.5 -22.5 10 q-17.5 -2.5 -12.5 -17.5z"
                opacity=".38"
              />
              <path
                d="M1567.5 92.5 q12.5 -7.5 22.5 2.5 q7.5 10 -2.5 17.5 q-12.5 5 -20 -5 q-5 -7.5 0 -15z"
                opacity=".32"
              />
              <path d="M1545 140 q15 -7.5 27.5 2.5 q7.5 10 -5 17.5 q-15 5 -25 -5z" opacity=".3" />
            </g>
            <use href="#crater" transform="translate(1581.25 152.5) scale(8.75)" />
            <use href="#crater" transform="translate(1537.5 152.5) scale(6.25)" />
            <use href="#crater" transform="translate(1588.75 115) scale(5.625)" />
            <use href="#crater" transform="translate(1545 100) scale(6.25)" />
            <use href="#crater" transform="translate(1522.5 127.5) scale(5)" />
            <use href="#crater" transform="translate(1572.5 175) scale(5)" />
            <circle cx="1560" cy="130" r="57.5" fill="url(#moonTerm)" />
          </g>
          <circle
            cx="1560"
            cy="130"
            r="56.9"
            fill="none"
            stroke="#fff"
            stroke-opacity=".45"
            stroke-width="1"
          />
          <use href="#cloud" transform="translate(1610 178) scale(.55)" opacity=".85" />
          <g id="santaFlight" transform="translate(70 320) rotate(-11) scale(0.6)">
            <ellipse cx="90" cy="0" rx="260" ry="70" fill="url(#softB)" opacity=".18" />
            <path
              d="M-8 18 C-60 6 -110 36 -175 16 L-175 44 C-110 62 -60 32 -8 40 Z"
              fill="url(#trailG2)"
              opacity=".75"
            />
            <use href="#spark" transform="translate(-45 22) scale(.45)" />
            <use href="#spark" transform="translate(-95 30) scale(.35)" />
            <use href="#spark" transform="translate(-140 24) scale(.5)" />
            <use href="#spark" transform="translate(-70 40) scale(.25)" />
            <g opacity=".72">
              <use href="#deerB" transform="translate(210 -20) scale(.9)" />
              <use href="#deerA" transform="translate(270 -22) scale(.9)" />
            </g>
            <path
              d="M140 -6 Q185 -26 220 -34 T280 -34 T340 -34"
              fill="none"
              stroke="#d9a93a"
              stroke-width="1.8"
              stroke-linecap="round"
            />
            <path
              d="M140 0 Q190 -14 225 -26 T285 -26 T345 -26"
              fill="none"
              stroke="#8a5a1a"
              stroke-width="1.2"
              stroke-linecap="round"
            />
            <use href="#bell" transform="translate(180 -22) scale(.7)" />
            <use href="#bell" transform="translate(240 -36) scale(.7)" />
            <use href="#bell" transform="translate(300 -36) scale(.7)" />
            <use href="#bell" transform="translate(358 -34) scale(.7)" />
            <use href="#deerA" transform="translate(180 -4)" />
            <use href="#deerB" transform="translate(240 -4)" />
            <g transform="translate(300 -4)">
              <use href="#deerA" />
              <circle cx="64" cy="-36" r="16" fill="url(#noseGlow)" />
              <circle cx="64" cy="-36" r="5.5" fill="#ff2a1f" />
              <circle cx="62.5" cy="-37.5" r="1.6" fill="#fff" opacity=".8" />
            </g>
            <path
              d="M-14 46 Q70 58 150 40"
              fill="none"
              stroke="url(#gold)"
              stroke-width="3.5"
              stroke-linecap="round"
            />
            <path
              d="M-14 46 q-6 -2 -4 -8"
              fill="none"
              stroke="url(#gold)"
              stroke-width="3.5"
              stroke-linecap="round"
            />
            <use href="#sack" />
            <use href="#santa" />
            <use href="#sleigh" />
            <path d="M86 -20 Q150 -28 222 -36" fill="none" stroke="#5a2a12" stroke-width="1.2" />
            <circle cx="86" cy="-20" r="4.5" fill="#c4161c" />
          </g>
          <path
            d="M0 500 L80 462 L150 486 L240 436 L320 474 L410 446 L500 490 L590 452 L690 482 L780 438 L880 478 L960 450 L1050 488 L1150 456 L1240 430 L1330 476 L1420 446 L1510 484 L1600 440 L1700 474 L1790 448 L1881 486 V620 H0Z"
            fill="url(#mtnVFarG)"
            opacity=".5"
            stroke="#9cc3ea"
            stroke-opacity=".14"
            stroke-width="1"
          />
          <g fill="#c3d9f5" opacity=".22">
            <path d="M240 436 L258 448 L251 448 L246 456 L240 450 L234 457 L230 447Z" />
            <path d="M780 438 L798 449 L791 449 L786 457 L780 451 L774 458 L770 448Z" />
            <path d="M1240 430 L1258 441 L1251 441 L1246 449 L1240 443 L1234 450 L1230 440Z" />
            <path d="M1600 440 L1618 451 L1611 451 L1606 459 L1600 453 L1594 460 L1590 450Z" />
          </g>
          <path
            d="M0 548 L70 514 L120 532 L190 488 L250 466 L300 500 L350 486 L430 534 L520 506 L600 522 L670 496 L760 540 L850 478 L920 510 L980 492 L1060 536 L1150 512 L1250 482 L1330 520 L1410 498 L1490 536 L1570 506 L1680 462 L1760 502 L1830 482 L1881 508 V720 H0Z"
            fill="url(#mtnFarG)"
            stroke="#9cc3ea"
            stroke-opacity=".3"
            stroke-width="1.2"
          />
          <g fill="#c3d9f5" opacity=".55">
            <path d="M250 466 L272 481 L264 480 L258 490 L250 483 L243 492 L238 480 L232 473Z" />
            <path d="M850 478 L872 488 L864 489 L858 500 L850 492 L843 503 L837 490 L830 492Z" />
            <path
              d="M1250 482 L1270 491 L1263 492 L1257 502 L1250 495 L1243 505 L1238 493 L1232 487Z"
            />
            <path
              d="M1680 462 L1704 474 L1696 475 L1689 487 L1681 478 L1673 489 L1667 476 L1656 472Z"
            />
            <path
              d="M1830 482 L1850 492 L1843 493 L1837 502 L1830 495 L1823 504 L1819 491 L1815 486Z"
            />
          </g>
          <rect x="0" y="470" width="1881" height="150" fill="url(#hazeG)" />
          <path
            d="M0 598 L100 562 L180 584 L260 548 L340 580 L430 552 L520 590 L620 560 L720 594 L800 566 L900 598 L1000 570 L1100 600 L1200 566 L1300 596 L1400 560 L1500 592 L1600 556 L1700 590 L1780 564 L1881 592 V740 H0Z"
            fill="url(#mtnMidG)"
            stroke="#8db6e0"
            stroke-opacity=".25"
            stroke-width="1.2"
          />
          <g fill="#b4cdee" opacity=".38">
            <path d="M260 548 L275 554 L269 555 L264 562 L259 556 L253 563 L247 554Z" />
            <path d="M1600 556 L1613 560 L1608 561 L1603 568 L1599 562 L1594 569 L1587 561Z" />
          </g>
          <g fill="#0f2745">
            <use href="#farRow" transform="translate(0 618) scale(1.1)" />
            <use href="#farRow" transform="translate(880 618) scale(-1.1 1.1)" />
            <use href="#farRow" transform="translate(880 618) scale(1.1)" />
            <use href="#farRow" transform="translate(1760 618) scale(-1.1 1.1)" />
            <use href="#farRow" transform="translate(1760 618) scale(1.1)" />
          </g>
          <path
            d="M0 640 Q120 604 260 622 Q380 638 500 612 Q640 584 780 618 Q900 640 1010 614 Q1150 586 1290 620 Q1420 644 1540 612 Q1680 580 1800 614 Q1850 626 1881 612 V836 H0Z"
            fill="url(#hillFarG)"
            stroke="#8db6e0"
            stroke-opacity=".35"
            stroke-width="1.5"
          />
          <rect x="0" y="600" width="1881" height="150" fill="url(#hazeG)" />
          <use href="#farHouse" transform="translate(300 642) scale(.55)" />
          <use href="#farHouse" transform="translate(1500 654) scale(.5)" />
          <use href="#farHouse" transform="translate(640 606) scale(.4)" />
          <use href="#farHouse" transform="translate(900 634) scale(.38)" />
          <use href="#farHouse" transform="translate(1150 607) scale(.42)" />
          <use href="#farHouse" transform="translate(1690 600) scale(.4)" />
          <g fill="#0a2038">
            <use href="#miniTreeS" transform="translate(30 710) scale(1.5)" />
            <use href="#miniTreeS" transform="translate(100 706) scale(1.2)" />
            <use href="#miniTreeS" transform="translate(160 712) scale(1.1)" />
            <use href="#miniTreeS" transform="translate(220 710) scale(1.7)" />
            <use href="#miniTreeS" transform="translate(300 712) scale(1.3)" />
            <use href="#miniTreeS" transform="translate(370 718) scale(1.6)" />
            <use href="#miniTreeS" transform="translate(440 720) scale(1.2)" />
            <use href="#miniTreeS" transform="translate(510 715) scale(1.8)" />
            <use href="#miniTreeS" transform="translate(580 710) scale(1.3)" />
            <use href="#miniTreeS" transform="translate(650 704) scale(1.6)" />
            <use href="#miniTreeS" transform="translate(720 703) scale(1.25)" />
            <use href="#miniTreeS" transform="translate(790 708) scale(1.7)" />
            <use href="#miniTreeS" transform="translate(860 716) scale(1.3)" />
            <use href="#miniTreeS" transform="translate(930 722) scale(1.55)" />
            <use href="#miniTreeS" transform="translate(1000 724) scale(1.2)" />
            <use href="#miniTreeS" transform="translate(1070 720) scale(1.75)" />
            <use href="#miniTreeS" transform="translate(1140 712) scale(1.3)" />
            <use href="#miniTreeS" transform="translate(1215 704) scale(1.6)" />
            <use href="#miniTreeS" transform="translate(1290 701) scale(1.25)" />
            <use href="#miniTreeS" transform="translate(1365 704) scale(1.7)" />
            <use href="#miniTreeS" transform="translate(1440 714) scale(1.3)" />
            <use href="#miniTreeS" transform="translate(1510 722) scale(1.6)" />
            <use href="#miniTreeS" transform="translate(1580 724) scale(1.25)" />
            <use href="#miniTreeS" transform="translate(1650 718) scale(1.75)" />
            <use href="#miniTreeS" transform="translate(1720 708) scale(1.3)" />
            <use href="#miniTreeS" transform="translate(1780 710) scale(1.1)" />
            <use href="#miniTreeS" transform="translate(1850 704) scale(1.55)" />
          </g>
          <path
            d="M0 712 Q140 684 300 702 Q440 720 580 700 Q720 680 860 706 Q1000 724 1140 702 Q1290 678 1440 704 Q1580 724 1720 698 Q1810 684 1881 700 V836 H0Z"
            fill="url(#hillNearG)"
            stroke="#a8cdf0"
            stroke-opacity=".35"
            stroke-width="1.5"
          />
          <g id="bokeh">
            <circle cx="196" cy="690" r="3" fill="#ffc46a" opacity=".5" />
            <circle cx="352" cy="680" r="2.4" fill="#9fd0ff" opacity=".45" />
            <circle cx="548" cy="688" r="3" fill="#ffc46a" opacity=".5" />
            <circle cx="738" cy="676" r="2.4" fill="#ff8f7a" opacity=".45" />
            <circle cx="966" cy="694" r="3" fill="#ffc46a" opacity=".5" />
            <circle cx="1128" cy="682" r="2.4" fill="#9fd0ff" opacity=".45" />
            <circle cx="1334" cy="674" r="3" fill="#ffc46a" opacity=".5" />
            <circle cx="1522" cy="692" r="2.4" fill="#8fe8b4" opacity=".45" />
            <circle cx="1688" cy="688" r="3" fill="#ffc46a" opacity=".5" />
            <circle cx="430" cy="662" r="2" fill="#ffd98a" opacity=".4" />
            <circle cx="820" cy="660" r="2" fill="#ffd98a" opacity=".4" />
            <circle cx="1240" cy="658" r="2" fill="#ffd98a" opacity=".4" />
            <circle cx="1600" cy="664" r="2" fill="#ffd98a" opacity=".4" />
          </g>
          <g fill="#fff" opacity=".9">
            <use href="#twinkle" transform="translate(260 744) scale(.6)" />
            <use href="#twinkle" transform="translate(690 752) scale(.55)" />
            <use href="#twinkle" transform="translate(1260 748) scale(.6)" />
            <use href="#twinkle" transform="translate(1690 742) scale(.55)" />
          </g>
          <g fill="#e8f4ff" opacity=".85">
            <use href="#twinkle" transform="translate(430 728) scale(.5)" />
            <use href="#twinkle" transform="translate(560 746) scale(.6)" />
            <use href="#twinkle" transform="translate(820 740) scale(.55)" />
            <use href="#twinkle" transform="translate(980 750) scale(.5)" />
            <use href="#twinkle" transform="translate(1120 742) scale(.5)" />
            <use href="#twinkle" transform="translate(1380 736) scale(.6)" />
            <use href="#twinkle" transform="translate(1540 750) scale(.5)" />
            <use href="#twinkle" transform="translate(1830 752) scale(.55)" />
            <use href="#twinkle" transform="translate(700 620) scale(.45)" />
            <use href="#twinkle" transform="translate(1330 626) scale(.45)" />
            <use href="#twinkle" transform="translate(110 640) scale(.45)" />
            <use href="#twinkle" transform="translate(1760 628) scale(.45)" />
          </g>
          <g id="stepsL">
            <use href="#foot" transform="translate(96 730) rotate(11)" />
            <use href="#foot" transform="translate(116 738) rotate(11)" />
            <use href="#foot" transform="translate(138 741) rotate(11)" />
            <use href="#foot" transform="translate(160 749) rotate(11)" />
            <use href="#foot" transform="translate(184 751) rotate(11)" />
            <use href="#foot" transform="translate(208 759) rotate(11)" />
            <use href="#foot" transform="translate(232 760) rotate(11)" />
            <use href="#foot" transform="translate(256 767) rotate(11)" />
            <use href="#foot" transform="translate(280 768) rotate(11)" />
            <use href="#foot" transform="translate(304 774) rotate(11)" />
          </g>
          <g id="stepsR">
            <use href="#foot" transform="translate(1786 731) rotate(-11)" />
            <use href="#foot" transform="translate(1764 739) rotate(-11)" />
            <use href="#foot" transform="translate(1742 741) rotate(-11)" />
            <use href="#foot" transform="translate(1718 749) rotate(-11)" />
            <use href="#foot" transform="translate(1694 751) rotate(-11)" />
            <use href="#foot" transform="translate(1670 759) rotate(-11)" />
            <use href="#foot" transform="translate(1646 760) rotate(-11)" />
            <use href="#foot" transform="translate(1622 767) rotate(-11)" />
            <use href="#foot" transform="translate(1598 768) rotate(-11)" />
            <use href="#foot" transform="translate(1574 774) rotate(-11)" />
          </g>
          <use href="#farHouse" transform="translate(1805 706) scale(1.2)" />
          <use href="#farHouse" transform="translate(62 718)" />
          <use href="#fence" transform="translate(-6 706)" />
          <use href="#fence" transform="translate(1775 704)" />
          <ellipse cx="118" cy="728" rx="64" ry="9" fill="url(#warmG)" />
          <ellipse cx="1760" cy="726" rx="64" ry="9" fill="url(#warmG)" />
          <use href="#lamp" transform="translate(118 726)" />
          <use href="#lamp" transform="translate(1760 724)" />
        </g>
        <g id="illustration" transform="translate(94.5 99.8) scale(.9)">
          <use href="#spark" transform="translate(831 132) scale(0.85)" />
          <use href="#spark" transform="translate(560 248) scale(0.76)" />
          <use href="#spark" transform="translate(1152 248) scale(0.95 1.1)" />
          <use href="#spark" transform="translate(1540 237) scale(0.8)" />
          <use href="#spark" transform="translate(154 440) scale(0.88 0.96)" />
          <use href="#spark" transform="translate(1695 440) scale(0.85)" />
          <use href="#flake" transform="translate(612 162)" />
          <use href="#flake" transform="translate(322 267) rotate(15) scale(0.8)" />
          <use href="#flake" transform="translate(1287 215)" />
          <use href="#flake" transform="translate(1653 346) rotate(10) scale(0.85)" />
          <g transform="translate(468 400) scale(1.5 2)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g transform="translate(468 330) scale(1.3 1.3)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g transform="translate(468 270) scale(.95 1.25)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g transform="translate(468 215) scale(.72 1)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g fill="none" stroke-linecap="round">
            <path
              d="M425 285 Q448 312 468 308 Q492 312 512 285"
              stroke="#0a0a0a"
              stroke-width="3.4"
            />
            <path
              d="M425 285 Q448 312 468 308 Q492 312 512 285"
              stroke="#555"
              stroke-width="1"
              opacity="0.6"
              transform="translate(0 -1)"
            />
          </g>
          <use href="#bulb" transform="translate(425 285) scale(.6)" />
          <use href="#bulb" transform="translate(447 304) scale(.6)" />
          <use href="#bulb" transform="translate(468 308) scale(.6)" />
          <use href="#bulb" transform="translate(491 304) scale(.6)" />
          <use href="#bulb" transform="translate(512 285) scale(.6)" />
          <path class="tl" d="M426 321 V335" stroke="#e0b94f" stroke-width="1.5" />
          <g transform="translate(426 353) scale(12)"><use href="#ornH" fill="url(#oRed)" /></g>
          <path class="tl" d="M510 321 V335" stroke="#e0b94f" stroke-width="1.5" />
          <g transform="translate(510 364) scale(19)"><use href="#ornH" fill="url(#oGold)" /></g>
          <g transform="translate(1412 400) scale(1.55 2)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g transform="translate(1412 330) scale(1.3 1.5)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g transform="translate(1412 265) scale(1.05 1.3)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g transform="translate(1412 200) scale(.75 1)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g fill="none" stroke-linecap="round">
            <path
              d="M1372 262 Q1395 292 1412 288 Q1430 292 1452 262"
              stroke="#0a0a0a"
              stroke-width="3.4"
            />
            <path
              d="M1372 262 Q1395 292 1412 288 Q1430 292 1452 262"
              stroke="#555"
              stroke-width="1"
              opacity="0.6"
              transform="translate(0 -1)"
            />
          </g>
          <use href="#bulb" transform="translate(1372 262) scale(.6)" />
          <use href="#bulb" transform="translate(1393 283) scale(.6)" />
          <use href="#bulb" transform="translate(1412 288) scale(.6)" />
          <use href="#bulb" transform="translate(1431 283) scale(.6)" />
          <use href="#bulb" transform="translate(1452 262) scale(.6)" />
          <path class="tl" d="M1397 306 V320" stroke="#e0b94f" stroke-width="1.5" />
          <g transform="translate(1397 340) scale(13)"><use href="#ornH" fill="url(#oRed)" /></g>
          <path class="tl" d="M1455.5 306 V320" stroke="#e0b94f" stroke-width="1.5" />
          <g transform="translate(1455.5 341) scale(14)"><use href="#ornH" fill="url(#oGold)" /></g>
          <g transform="translate(938 370) scale(2.5 2.25)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g transform="translate(938 280) scale(2.2 1.75)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g transform="translate(938 205) scale(1.75 1.65)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g transform="translate(938 150) scale(1.3 1.35)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g transform="translate(938 118) scale(.85 .95)">
            <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
            <use href="#tier" />
          </g>
          <g fill="none" stroke-linecap="round">
            <g stroke="#0a0a0a" stroke-width="3.4">
              <path d="M805 352 Q872 378 938 362 Q1010 378 1078 352" />
              <path d="M845 255 Q890 290 938 288 Q990 290 1032 255" />
            </g>
            <g stroke="#555" stroke-width="1" opacity="0.6" transform="translate(0 -1)">
              <path d="M805 352 Q872 378 938 362 Q1010 378 1078 352" />
              <path d="M845 255 Q890 290 938 288 Q990 290 1032 255" />
            </g>
          </g>
          <use href="#bulb" transform="translate(805 352) scale(.6)" />
          <use href="#bulb" transform="translate(898 368) scale(.6)" />
          <use href="#bulb" transform="translate(938 362) scale(.6)" />
          <use href="#bulb" transform="translate(966 367) scale(.6)" />
          <use href="#bulb" transform="translate(1009 368) scale(.6)" />
          <use href="#bulb" transform="translate(1078 352) scale(.6)" />
          <use href="#bulb" transform="translate(845 255) scale(.6)" />
          <use href="#bulb" transform="translate(890 281) scale(.6)" />
          <use href="#bulb" transform="translate(938 288) scale(.6)" />
          <use href="#bulb" transform="translate(988 281) scale(.6)" />
          <use href="#bulb" transform="translate(1032 255) scale(.6)" />
          <path class="tl" d="M921 219 V233" stroke="#e0b94f" stroke-width="1.5" />
          <g transform="translate(921 260) scale(18)"><use href="#ornH" fill="url(#oGold)" /></g>
          <path class="tl" d="M987.3 219 V232" stroke="#e0b94f" stroke-width="1.4" />
          <g transform="translate(987.3 243) scale(7)"><use href="#ornH" fill="url(#oLime)" /></g>
          <path class="tl" d="M862.6 294 V303.5" stroke="#e0b94f" stroke-width="1.5" />
          <g transform="translate(862.6 337) scale(22)"><use href="#ornH" fill="url(#oRed)" /></g>
          <path class="tl" d="M1013.4 294 V303" stroke="#e0b94f" stroke-width="1.5" />
          <g transform="translate(1013.4 338) scale(23)"><use href="#ornH" fill="url(#oRed)" /></g>
          <path class="tl" d="M836.5 381 V396" stroke="#e0b94f" stroke-width="1.5" />
          <g transform="translate(836.5 417) scale(14)"><use href="#ornH" fill="url(#oGold)" /></g>
          <path class="tl" d="M1039.5 381 V395" stroke="#e0b94f" stroke-width="1.5" />
          <g transform="translate(1039.5 429) scale(22)"><use href="#ornH" fill="url(#oRed)" /></g>
          <use href="#starTopper" />
          <g id="cornerTree">
            <g transform="translate(1830 391.5) scale(1.5 2.43)">
              <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
              <use href="#tier" />
            </g>
            <g transform="translate(1830 304.5) scale(1.275 2.1)">
              <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
              <use href="#tier" />
            </g>
            <g transform="translate(1830 225) scale(1.02 1.725)">
              <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
              <use href="#tier" />
            </g>
            <g transform="translate(1830 150) scale(.75 1.35)">
              <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
              <use href="#tier" />
            </g>
            <g transform="translate(1830 91.5) scale(.48 .975)">
              <use href="#tierP" fill="#04230f" opacity=".55" transform="translate(0 6)" />
              <use href="#tier" />
            </g>
            <g fill="none" stroke-linecap="round">
              <g stroke="#0a0a0a" stroke-width="4.8">
                <path d="M1734 558 Q1830 610.5 1926 558" />
                <path d="M1740 472.5 Q1830 514.5 1920 472.5" />
                <path d="M1761 355.5 Q1830 391.5 1899 355.5" />
                <path d="M1779 253.5 Q1830 280.5 1881 253.5" />
              </g>
              <g stroke="#555" stroke-width="1.5" opacity=".6" transform="translate(0 -1.5)">
                <path d="M1734 558 Q1830 610.5 1926 558" />
                <path d="M1740 472.5 Q1830 514.5 1920 472.5" />
                <path d="M1761 355.5 Q1830 391.5 1899 355.5" />
                <path d="M1779 253.5 Q1830 280.5 1881 253.5" />
              </g>
            </g>
            <use href="#bulb" transform="translate(1734 558) scale(.9)" />
            <use href="#bulb" transform="translate(1782 577.5) scale(.9)" />
            <use href="#bulb" transform="translate(1830 583.5) scale(.9)" />
            <use href="#bulb" transform="translate(1878 577.5) scale(.9)" />
            <use href="#bulb" transform="translate(1926 558) scale(.9)" />
            <use href="#bulb" transform="translate(1740 472.5) scale(.9)" />
            <use href="#bulb" transform="translate(1785 487.5) scale(.9)" />
            <use href="#bulb" transform="translate(1830 493.5) scale(.9)" />
            <use href="#bulb" transform="translate(1875 487.5) scale(.9)" />
            <use href="#bulb" transform="translate(1920 472.5) scale(.9)" />
            <use href="#bulb" transform="translate(1761 355.5) scale(.9)" />
            <use href="#bulb" transform="translate(1795.5 369) scale(.9)" />
            <use href="#bulb" transform="translate(1830 373.5) scale(.9)" />
            <use href="#bulb" transform="translate(1864.5 369) scale(.9)" />
            <use href="#bulb" transform="translate(1899 355.5) scale(.9)" />
            <use href="#bulb" transform="translate(1779 253.5) scale(.9)" />
            <use href="#bulb" transform="translate(1830 267) scale(.9)" />
            <use href="#bulb" transform="translate(1881 253.5) scale(.9)" />
            <circle cx="1767" cy="613.5" r="15" fill="url(#oGold)" />
            <circle cx="1899" cy="625.5" r="15" fill="url(#oRed)" />
            <circle cx="1779" cy="520.5" r="13.5" fill="url(#oLime)" />
            <circle cx="1884" cy="433.5" r="12" fill="url(#oGold)" />
            <circle cx="1815" cy="328.5" r="10.5" fill="url(#oRed)" />
            <use href="#cane" transform="translate(1803 556.5) rotate(-6) scale(.75)" />
            <use href="#cane" transform="translate(1860 472.5) rotate(6) scale(.675)" />
            <use href="#cane" transform="translate(1815 376.5) rotate(-4) scale(.57)" />
            <use href="#starTopper" transform="translate(1830 72) scale(.75) translate(-938 -84)" />
          </g>
          <path
            d="M-900 712 L-260 700 C-160 690 -60 676 60 664 C220 646 330 622 480 612 C640 604 800 598 940 598 C1100 598 1260 598 1420 606 C1560 616 1700 640 1853 668 C1960 686 2060 698 2140 706 L2800 712 V900 H-900Z"
            fill="url(#platFront)"
          />
          <path
            d="M-900 712 L-260 700 C-160 690 -60 676 60 664 C220 646 330 622 480 612 C640 604 800 598 940 598 C1100 598 1260 598 1420 606 C1560 616 1700 640 1853 668 C1960 686 2060 698 2140 706 L2800 712 L2800 752 L2140 744 C2060 736 1960 726 1853 710 C1700 682 1560 656 1420 646 C1260 638 1100 638 940 638 C800 638 640 644 480 652 C330 662 220 686 60 704 C-60 716 -160 730 -260 742 L-900 752Z"
            fill="url(#platTop)"
          />
          <g fill="#c3d5f1">
            <ellipse cx="-10" cy="766" rx="36" ry="10" />
            <ellipse cx="55" cy="768" rx="32" ry="10" />
            <ellipse cx="125" cy="766" rx="38" ry="11" />
            <ellipse cx="195" cy="768" rx="30" ry="9" />
            <ellipse cx="262" cy="766" rx="40" ry="12" />
            <ellipse cx="338" cy="769" rx="28" ry="8" />
            <ellipse cx="410" cy="766" rx="36" ry="10" />
            <ellipse cx="490" cy="768" rx="42" ry="12" />
            <ellipse cx="575" cy="766" rx="30" ry="9" />
            <ellipse cx="650" cy="769" rx="38" ry="10" />
            <ellipse cx="735" cy="766" rx="34" ry="11" />
            <ellipse cx="820" cy="768" rx="44" ry="12" />
            <ellipse cx="910" cy="766" rx="30" ry="9" />
            <ellipse cx="990" cy="769" rx="38" ry="10" />
            <ellipse cx="1075" cy="766" rx="42" ry="12" />
            <ellipse cx="1160" cy="768" rx="28" ry="8" />
            <ellipse cx="1238" cy="766" rx="36" ry="11" />
            <ellipse cx="1322" cy="769" rx="40" ry="10" />
            <ellipse cx="1405" cy="766" rx="32" ry="9" />
            <ellipse cx="1485" cy="768" rx="44" ry="12" />
            <ellipse cx="1572" cy="766" rx="30" ry="9" />
            <ellipse cx="1648" cy="769" rx="38" ry="11" />
            <ellipse cx="1722" cy="766" rx="40" ry="11" />
            <ellipse cx="1790" cy="768" rx="36" ry="10" />
            <ellipse cx="1860" cy="766" rx="38" ry="11" />
          </g>
          <path
            d="M-900 712 L-260 700 C-160 690 -60 676 60 664 C220 646 330 622 480 612 C640 604 800 598 940 598 C1100 598 1260 598 1420 606 C1560 616 1700 640 1853 668 C1960 686 2060 698 2140 706 L2800 712"
            fill="none"
            stroke="#ffffff"
            stroke-width="3"
            opacity=".9"
          />
          <g fill="url(#softShadow)" opacity=".42">
            <ellipse cx="668" cy="640" rx="46" ry="11" />
            <ellipse cx="782" cy="640" rx="46" ry="11" />
            <ellipse cx="864" cy="730" rx="48" ry="10" />
            <ellipse cx="1088" cy="637" rx="42" ry="10" />
            <ellipse cx="1172" cy="639" rx="42" ry="10" />
            <ellipse cx="1258" cy="637" rx="42" ry="10" />
            <ellipse cx="1338" cy="630" rx="46" ry="10" />
            <ellipse cx="1470" cy="632" rx="46" ry="10" />
            <ellipse cx="460" cy="646" rx="55" ry="11" />
          </g>
          <g
            fill="none"
            stroke="#0a0a0a"
            stroke-width="4.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M596 368 C578 366 561 362 561 376" />
            <path d="M613 410 C613 424 528 418 528 432" />
          </g>
          <path
            d="M585 360 Q605 358 618 375 Q620 390 610 405 L480 630 Q470 640 445 636 Q428 632 432 612 L560 385Z"
            fill="#0e3d3b"
            transform="translate(10 6)"
          />
          <path
            d="M585 360 Q605 358 618 375 Q620 390 610 405 L480 630 Q470 640 445 636 Q428 632 432 612 L560 385Z"
            fill="url(#slash)"
          />
          <path
            d="M590 372 L452 610"
            fill="none"
            stroke="#b5fff0"
            stroke-width="3"
            opacity=".35"
            stroke-linecap="round"
          />
          <rect x="366" y="548" width="70" height="54" rx="12" fill="#15213a" />
          <g fill="none" stroke-linecap="round" stroke-linejoin="round">
            <g stroke="#17264a" stroke-width="56" transform="translate(10 12)">
              <use href="#lN" />
              <use href="#lP" />
              <use href="#lX" />
            </g>
            <use href="#lM" stroke="#17264a" stroke-width="50" transform="translate(10 12)" />
            <g stroke="#cddcf3" stroke-width="56">
              <use href="#lN" />
              <use href="#lP" />
              <use href="#lX" />
            </g>
            <use href="#lM" stroke="#cddcf3" stroke-width="50" />
            <g stroke="#fdfeff" stroke-width="46" transform="translate(-3 -4)">
              <use href="#lN" />
              <use href="#lP" />
              <use href="#lX" />
            </g>
            <use href="#lM" stroke="#fdfeff" stroke-width="40" transform="translate(-3 -4)" />
          </g>
          <g fill="url(#snowG)" stroke="#c4d8f3" stroke-width="1.5">
            <ellipse cx="664" cy="635" rx="35" ry="6" />
            <ellipse cx="786" cy="636" rx="33" ry="5.5" />
            <ellipse cx="866" cy="725" rx="32" ry="5.5" />
            <ellipse cx="1086" cy="632" rx="31" ry="5.5" />
            <ellipse cx="1174" cy="633" rx="33" ry="6" />
            <ellipse cx="1256" cy="631" rx="30" ry="5.5" />
            <ellipse cx="1336" cy="625" rx="34" ry="5.5" />
            <ellipse cx="1472" cy="626" rx="34" ry="6" />
            <ellipse cx="462" cy="643" rx="38" ry="5.5" />
          </g>
          <use href="#snowLetterShapes" fill="#8fa9d9" transform="translate(0 5)" />
          <use
            href="#snowLetterShapes"
            fill="#c9daf3"
            stroke="#c4d8f3"
            stroke-width="5"
            stroke-linejoin="round"
          />
          <g clip-path="url(#lettersClip)">
            <use href="#sN" fill="url(#snowG)" transform="translate(0 -6)" />
            <use href="#sP" fill="url(#snowG)" transform="translate(0 -8)" />
            <use href="#sM" fill="url(#snowG)" transform="translate(0 -5)" />
            <g fill="none" stroke-linecap="round">
              <g stroke="#b9cbea" stroke-width="2.4" opacity=".85">
                <path d="M696 438 Q710 446 726 440" />
                <path d="M758 428 Q768 436 782 434" />
                <path d="M654 460 Q662 454 670 458" />
                <path d="M850 436 Q858 444 872 440" />
                <path d="M920 428 Q936 436 954 430" />
                <path d="M984 438 Q996 448 1008 446" />
                <path d="M1020 480 Q1026 488 1034 486" />
                <path d="M1086 444 Q1098 452 1112 446" />
                <path d="M1146 436 Q1158 442 1168 438" />
                <path d="M1216 432 Q1230 440 1244 434" />
                <path d="M1270 462 Q1278 468 1284 464" />
              </g>
              <g stroke="#ffffff" stroke-width="3.4" opacity=".95">
                <path d="M680 426 Q702 412 730 412" />
                <path d="M866 418 Q880 410 896 414" />
                <path d="M936 412 Q958 406 982 414" />
                <path d="M1112 424 Q1134 416 1156 424" />
                <path d="M1214 420 Q1232 414 1250 424" />
              </g>
            </g>
          </g>
          <use href="#sClumps" fill="url(#snowG)" />
          <use href="#spark" transform="translate(722 412) scale(.2)" />
          <use href="#spark" transform="translate(944 408) scale(.16)" />
          <use href="#spark" transform="translate(1136 420) scale(.18)" />
          <use href="#spark" transform="translate(1268 428) scale(.14)" />
          <use href="#snowX" fill="#8fa9d9" transform="translate(0 6)" />
          <use
            href="#snowX"
            fill="#c4d8f3"
            stroke="#c4d8f3"
            stroke-width="5"
            stroke-linejoin="round"
          />
          <use href="#snowX" fill="url(#snowG)" transform="translate(0 -3)" />
          <g id="santaHat">
            <use href="#hatBodyP" fill="url(#hatRed)" />
            <g clip-path="url(#hatBodyClip)">
              <path
                d="M1340 378 Q1390 360 1440 392 Q1500 420 1522 475"
                fill="none"
                stroke="#5c060d"
                stroke-width="28"
                opacity=".2"
                stroke-linecap="round"
              />
              <path
                d="M1340 378 Q1390 360 1440 392 Q1500 420 1522 475"
                fill="none"
                stroke="#5c060d"
                stroke-width="18"
                opacity=".3"
                stroke-linecap="round"
              />
              <circle cx="1566" cy="472" r="38" fill="url(#softHat)" />
              <path
                d="M1500 330 Q1550 330 1565 390 Q1570 420 1558 460 Q1555 400 1520 370Z"
                fill="#a80f18"
                opacity=".7"
              />
              <path
                d="M1405 352 Q1440 330 1490 328"
                fill="none"
                stroke="#ff8a82"
                stroke-width="22"
                opacity=".16"
                stroke-linecap="round"
              />
              <path
                d="M1405 352 Q1440 330 1490 328"
                fill="none"
                stroke="#ff8a82"
                stroke-width="12"
                opacity=".22"
                stroke-linecap="round"
              />
              <g fill="none" stroke-linecap="round">
                <path d="M1452 392 Q1446 366 1456 340" stroke="#8f0a13" stroke-width="3" />
                <path
                  d="M1457 393 Q1451 367 1461 341"
                  stroke="#ff6b66"
                  stroke-width="2"
                  opacity=".7"
                />
                <path d="M1500 420 Q1492 380 1506 336" stroke="#8f0a13" stroke-width="3" />
                <path
                  d="M1505 421 Q1497 381 1511 337"
                  stroke="#ff6b66"
                  stroke-width="2"
                  opacity=".7"
                />
                <path d="M1540 440 Q1548 400 1538 356" stroke="#8f0a13" stroke-width="3" />
                <path
                  d="M1545 441 Q1553 401 1543 357"
                  stroke="#ff6b66"
                  stroke-width="2"
                  opacity=".7"
                />
                <path
                  d="M1420 335 Q1470 322 1520 332"
                  stroke="#ff6b66"
                  stroke-width="4"
                  opacity=".6"
                />
              </g>
            </g>
            <use href="#hatBodyP" fill="none" stroke="#9c0e17" stroke-width="2" opacity=".55" />
            <use href="#hatFurShapes" fill="#8fa9d9" transform="translate(0 7)" />
            <use
              href="#hatFurShapes"
              fill="#c4d8f3"
              stroke="#c4d8f3"
              stroke-width="6"
              stroke-linejoin="round"
            />
            <use href="#hatFurShapes" fill="url(#furBand)" />
            <g clip-path="url(#hatFurClip)" fill="none" stroke-linecap="round">
              <path
                d="M1300 425 Q1330 438 1400 446 Q1440 456 1470 480 L1510 492"
                stroke="#9db8e6"
                stroke-width="20"
                opacity=".25"
              />
              <path
                d="M1300 425 Q1330 438 1400 446 Q1440 456 1470 480 L1510 492"
                stroke="#9db8e6"
                stroke-width="10"
                opacity=".35"
              />
              <g stroke="#b4c9ea" stroke-width="2.2" opacity=".85">
                <path d="M1322 398 q5 6 3 13" />
                <path d="M1350 392 q5 6 2 13" />
                <path d="M1380 388 q4 7 1 14" />
                <path d="M1410 396 q5 6 2 14" />
                <path d="M1436 410 q5 5 4 13" />
                <path d="M1462 428 q5 5 4 12" />
                <path d="M1484 448 q4 6 3 12" />
                <path d="M1366 410 q4 6 2 12" />
                <path d="M1396 418 q4 6 2 12" />
                <path d="M1424 428 q4 6 3 12" />
                <path d="M1448 444 q4 5 3 11" />
                <path d="M1336 412 q4 6 2 12" />
              </g>
              <path d="M1350 420 C1356 426 1366 428 1376 428" stroke="#bdd0ef" stroke-width="2.5" />
              <path d="M1456 440 C1466 450 1478 458 1490 462" stroke="#bdd0ef" stroke-width="2.5" />
              <path d="M1316 396 C1334 386 1360 380 1384 380" stroke="#fff" stroke-width="4" />
              <path d="M1410 384 C1440 394 1470 416 1490 446" stroke="#fff" stroke-width="4" />
            </g>
            <use href="#hatPomShapes" fill="#8fa9d9" transform="translate(0 6)" />
            <use
              href="#hatPomShapes"
              fill="#c4d8f3"
              stroke="#c4d8f3"
              stroke-width="5"
              stroke-linejoin="round"
            />
            <use href="#hatPomShapes" fill="url(#pomG)" />
            <g clip-path="url(#hatPomClip)" fill="none" stroke-linecap="round">
              <circle cx="1578" cy="476" r="30" fill="url(#softFur)" opacity=".7" />
              <g stroke="#b4c9ea" stroke-width="2.2">
                <path d="M1566 450 L1566 437" />
                <path d="M1580 458 L1594 454" />
                <path d="M1578 474 L1590 482" />
                <path d="M1558 474 L1552 488" />
                <path d="M1552 460 L1538 462" />
              </g>
              <path d="M1550 450 C1554 444 1560 440 1568 440" stroke="#fff" stroke-width="4" />
            </g>
            <ellipse
              cx="1556"
              cy="453"
              rx="6"
              ry="3.5"
              fill="#fff"
              opacity=".8"
              transform="rotate(-35 1556 453)"
            />
          </g>
          <use href="#driftsBack" fill="#8fa9d9" transform="translate(0 4)" />
          <use
            href="#driftsBack"
            fill="#c4d8f3"
            stroke="#c4d8f3"
            stroke-width="4"
            stroke-linejoin="round"
          />
          <use href="#driftsBack" fill="url(#snowG)" />
          <g transform="translate(0 50)">
            <g id="snowman">
              <use href="#pileSnowman" fill="url(#snowG)" stroke="#c0d3f1" stroke-width="2.5" />
              <g
                stroke="#b6cbee"
                stroke-width="3"
                stroke-linecap="round"
                fill="none"
                opacity="0.85"
              >
                <path d="M176 584 C184 600 184 620 178 644" />
                <path d="M244 562 C254 580 254 604 248 628" />
              </g>
              <g stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none">
                <path d="M158 604 C162 594 168 588 176 586" />
                <path d="M196 566 C208 558 222 558 234 564" />
              </g>
              <g fill="none" stroke-linecap="round" stroke-linejoin="round">
                <g stroke="#3d2210">
                  <path d="M252 526 Q214 508 180 473" stroke-width="10" />
                  <path d="M206 493 L190 503" stroke-width="8" />
                  <path d="M226 508 L236 526" stroke-width="8" />
                  <path d="M188 481 L176 472 M188 481 L198 468" stroke-width="7" />
                </g>
                <g stroke="#8d5a33">
                  <path d="M252 526 Q214 508 180 473" stroke-width="5.5" />
                  <path d="M206 493 L190 503" stroke-width="4" />
                  <path d="M226 508 L236 526" stroke-width="4" />
                  <path d="M188 481 L176 472 M188 481 L198 468" stroke-width="3.5" />
                </g>
              </g>
              <g fill="none" stroke-linecap="round" stroke-linejoin="round">
                <g stroke="#3d2210">
                  <path d="M385 505 Q412 490 438 456" stroke-width="10" />
                  <path d="M424 468 L444 478" stroke-width="7.5" />
                  <path d="M434 456 L446 454" stroke-width="7" />
                </g>
                <g stroke="#8d5a33">
                  <path d="M385 505 Q412 490 438 456" stroke-width="5.5" />
                  <path d="M424 468 L444 478" stroke-width="3.5" />
                  <path d="M434 456 L446 454" stroke-width="3.2" />
                </g>
              </g>
              <ellipse cx="325" cy="565" rx="108" ry="68" fill="url(#sBody)" />
              <g clip-path="url(#clipBody)">
                <ellipse cx="352" cy="640" rx="130" ry="58" fill="#b3c8ee" opacity="0.55" />
              </g>
              <ellipse
                cx="325"
                cy="565"
                rx="108"
                ry="68"
                fill="none"
                stroke="#c4d6f4"
                stroke-width="2"
              />
              <path
                d="M280 502 L309 504 L311 549 Q310 561 300 561 L290 559 Q281 557 282 547Z"
                fill="url(#sRed)"
              />
              <path
                d="M280 502 L292 504 L292 558 L290 559 Q281 557 282 547Z"
                fill="#a50d16"
                opacity="0.45"
              />
              <path
                d="M298 508 L298 548"
                stroke="#ff7b76"
                stroke-width="3"
                stroke-linecap="round"
                opacity="0.7"
              />
              <circle cx="320" cy="440" r="58" fill="url(#sHead)" />
              <g clip-path="url(#clipHead)">
                <ellipse cx="346" cy="494" rx="80" ry="30" fill="#b3c8ee" opacity="0.5" />
                <ellipse cx="302" cy="408" rx="66" ry="15" fill="#8fa8d6" opacity="0.65" />
              </g>
              <circle cx="320" cy="440" r="58" fill="none" stroke="#c4d6f4" stroke-width="2" />
              <path
                d="M245 489 Q252 480 272 485 Q322 507 372 478 Q385 472 385 484 L384 499 Q379 509 367 513 Q323 530 278 517 Q254 513 246 505Z"
                fill="url(#sRed)"
              />
              <path
                d="M245 489 Q252 480 272 485 Q322 507 372 478 Q385 472 385 484"
                fill="none"
                stroke="#ff7b76"
                stroke-width="2.5"
                opacity="0.7"
              />
              <path
                d="M246 505 Q254 513 278 517 Q323 530 367 513 Q379 509 384 499"
                fill="none"
                stroke="#8f0a13"
                stroke-width="3"
                opacity="0.5"
              />
              <path
                d="M264 494 Q270 502 268 513 M302 505 Q306 515 304 524 M340 505 Q342 513 340 521"
                stroke="#9c0e17"
                stroke-width="2.5"
                stroke-linecap="round"
                fill="none"
                opacity="0.45"
              />
              <circle cx="298" cy="428" r="6" fill="#0f0f14" />
              <circle cx="296.5" cy="426" r="1.8" fill="#fff" opacity="0.8" />
              <circle cx="335" cy="421" r="6" fill="#0f0f14" />
              <circle cx="333.5" cy="419" r="1.8" fill="#fff" opacity="0.8" />
              <path
                d="M316 433 Q336 421 355 424 Q352 437 335 442 Q322 445 316 441Z"
                fill="url(#sCarrot)"
              />
              <path
                d="M322 436 Q336 429 348 428"
                stroke="#d9520a"
                stroke-width="2"
                stroke-linecap="round"
                fill="none"
              />
              <path
                d="M328 431 Q338 427 346 426"
                stroke="#ffc995"
                stroke-width="2"
                stroke-linecap="round"
                fill="none"
                opacity="0.8"
              />
              <g fill="#0f0f14">
                <circle cx="300" cy="450" r="3.4" />
                <circle cx="311" cy="458" r="3.4" />
                <circle cx="325" cy="462" r="3.4" />
                <circle cx="339" cy="460" r="3.4" />
                <circle cx="350" cy="452" r="3.4" />
              </g>
              <g transform="rotate(-7 300 398)">
                <ellipse cx="300" cy="398" rx="76" ry="15" fill="url(#sBrim)" />
                <path
                  d="M232 402 Q262 416 300 417"
                  stroke="#4a4a55"
                  stroke-width="3"
                  stroke-linecap="round"
                  fill="none"
                  opacity="0.5"
                />
                <path d="M255 338 L255 392 Q300 416 345 392 L345 338Z" fill="url(#sHat)" />
                <ellipse cx="300" cy="338" rx="45" ry="11" fill="#2d2d36" />
                <ellipse cx="300" cy="338" rx="37" ry="7.5" fill="#15151b" />
                <path
                  d="M265 348 L265 386"
                  stroke="#5a5a65"
                  stroke-width="5"
                  stroke-linecap="round"
                  opacity="0.6"
                />
                <path d="M255 362 Q300 376 345 362 L345 386 Q300 410 255 386Z" fill="url(#sRed)" />
                <path
                  d="M255 362 Q300 376 345 362"
                  fill="none"
                  stroke="#ff7b76"
                  stroke-width="2"
                  opacity="0.7"
                />
              </g>
            </g>
          </g>
          <use href="#snowmanMound" fill="#8fa9d9" transform="translate(0 4)" />
          <use
            href="#snowmanMound"
            fill="#c4d8f3"
            stroke="#c4d8f3"
            stroke-width="4"
            stroke-linejoin="round"
          />
          <use href="#snowmanMound" fill="url(#snowG)" />
          <path
            d="M160 722 Q176 728 194 722 M236 712 Q254 718 272 712"
            fill="none"
            stroke="#b4c9ea"
            stroke-width="2.2"
            stroke-linecap="round"
            opacity=".85"
          />
          <g fill="url(#softShadow)" opacity=".38">
            <ellipse cx="246" cy="704" rx="78" ry="12" />
            <ellipse cx="314" cy="735" rx="58" ry="10" />
            <ellipse cx="1660" cy="689" rx="84" ry="12" />
            <ellipse cx="1606" cy="702" rx="66" ry="11" />
          </g>
          <g transform="translate(241 588) scale(.95)">
            <use href="#bodyBase" fill="url(#gRed)" />
            <use href="#bodyBase" fill="url(#pDots)" />
            <use href="#giftFX" />
            <use href="#ribBodyGold" />
            <use href="#lidBase" fill="url(#gRed)" />
            <use href="#lidBase" fill="url(#pDots)" />
            <use href="#lidFX" />
            <use href="#ribLidGold" />
            <use href="#capGL" fill="#8fa9d9" transform="translate(0 4)" />
            <use
              href="#capGL"
              fill="#c4d8f3"
              stroke="#c4d8f3"
              stroke-width="4"
              stroke-linejoin="round"
            />
            <use href="#capGL" fill="url(#snowG)" transform="translate(0 -2)" />
            <path
              d="M-7 3 C-22 14 -34 30 -30 62"
              fill="none"
              stroke="#e0b94f"
              stroke-width="1.6"
              stroke-linecap="round"
            />
            <g transform="translate(-30 62) rotate(8)"><use href="#giftTag" /></g>
            <use href="#bowShape" fill="url(#gold)" stroke="#9a6414" stroke-width="1.4" />
            <use href="#spark" transform="translate(-3 -7) scale(.16)" />
          </g>
          <ellipse
            cx="241"
            cy="701"
            rx="58"
            ry="8"
            fill="url(#snowG)"
            stroke="#c4d8f3"
            stroke-width="1.5"
          />
          <g transform="translate(309 643) scale(.75)">
            <use href="#bodyBase" fill="url(#gGreen)" />
            <use href="#bodyBase" fill="url(#pStripe)" />
            <use href="#giftFX" />
            <use href="#ribBodyRed" />
            <use href="#lidBase" fill="url(#gGreen)" />
            <use href="#lidBase" fill="url(#pStripe)" />
            <use href="#lidFX" />
            <use href="#ribLidRed" />
            <use href="#capGLg" fill="#8fa9d9" transform="translate(0 4)" />
            <use
              href="#capGLg"
              fill="#c4d8f3"
              stroke="#c4d8f3"
              stroke-width="4"
              stroke-linejoin="round"
            />
            <use href="#capGLg" fill="url(#snowG)" transform="translate(0 -2)" />
            <use href="#bowShape" fill="url(#red)" stroke="#7a0a12" stroke-width="1.6" />
          </g>
          <ellipse
            cx="309"
            cy="732"
            rx="47"
            ry="6.5"
            fill="url(#snowG)"
            stroke="#c4d8f3"
            stroke-width="1.5"
          />
          <g transform="translate(1655 526)">
            <g transform="scale(1.1 1.35)">
              <use href="#bodyBase" fill="url(#gOrange)" />
              <use href="#bodyBase" fill="url(#pStarO)" />
              <use href="#giftFX" />
              <use href="#ribBodyGold" />
              <use href="#lidBase" fill="url(#gOrange)" />
              <use href="#lidBase" fill="url(#pStarO)" />
              <use href="#lidFX" />
              <use href="#ribLidGold" />
            </g>
            <use href="#capGR" fill="#8fa9d9" transform="translate(0 4)" />
            <use
              href="#capGR"
              fill="#c4d8f3"
              stroke="#c4d8f3"
              stroke-width="4"
              stroke-linejoin="round"
            />
            <use href="#capGR" fill="url(#snowG)" transform="translate(0 -2)" />
            <path
              d="M7 3 C26 18 42 40 34 70"
              fill="none"
              stroke="#c8202b"
              stroke-width="1.6"
              stroke-linecap="round"
            />
            <g transform="translate(34 70) rotate(-8)"><use href="#giftTag" /></g>
            <use href="#bowShape" fill="url(#gold)" stroke="#9a6414" stroke-width="1.4" />
            <use href="#spark" transform="translate(-3 -7) scale(.16)" />
          </g>
          <ellipse
            cx="1655"
            cy="686"
            rx="66"
            ry="8"
            fill="url(#snowG)"
            stroke="#c4d8f3"
            stroke-width="1.5"
          />
          <g transform="translate(1601 598) scale(.85)">
            <use href="#bodyBase" fill="url(#gGreen)" />
            <use href="#bodyBase" fill="url(#pGing)" />
            <use href="#giftFX" />
            <use href="#ribBodyRed" />
            <use href="#lidBase" fill="url(#gGreen)" />
            <use href="#lidBase" fill="url(#pGing)" />
            <use href="#lidFX" />
            <use href="#ribLidRed" />
            <use href="#capGRg" fill="#8fa9d9" transform="translate(0 4)" />
            <use
              href="#capGRg"
              fill="#c4d8f3"
              stroke="#c4d8f3"
              stroke-width="4"
              stroke-linejoin="round"
            />
            <use href="#capGRg" fill="url(#snowG)" transform="translate(0 -2)" />
            <use href="#bowShape" fill="url(#red)" stroke="#7a0a12" stroke-width="1.6" />
          </g>
          <ellipse
            cx="1601"
            cy="699"
            rx="52"
            ry="7"
            fill="url(#snowG)"
            stroke="#c4d8f3"
            stroke-width="1.5"
          />
          <g id="cornerGifts">
            <g transform="translate(1838 575) scale(.8)">
              <use href="#bodyBase" fill="url(#gBlue)" />
              <use href="#bodyBase" fill="url(#pStripe)" />
              <use href="#giftFX" />
              <use href="#ribBodyRed" />
              <use href="#lidBase" fill="url(#gBlue)" />
              <use href="#lidBase" fill="url(#pStripe)" />
              <use href="#lidFX" />
              <use href="#ribLidRed" />
              <use href="#capGLg" fill="#8fa9d9" transform="translate(0 4)" />
              <use
                href="#capGLg"
                fill="#c4d8f3"
                stroke="#c4d8f3"
                stroke-width="4"
                stroke-linejoin="round"
              />
              <use href="#capGLg" fill="url(#snowG)" transform="translate(0 -2)" />
              <use href="#bowShape" fill="url(#red)" stroke="#7a0a12" stroke-width="1.6" />
            </g>
            <ellipse
              cx="1838"
              cy="669"
              rx="50"
              ry="6.5"
              fill="url(#snowG)"
              stroke="#c4d8f3"
              stroke-width="1.5"
            />
            <g transform="translate(1766 606) scale(.7)">
              <use href="#bodyBase" fill="url(#gPurple)" />
              <use href="#bodyBase" fill="url(#pDots)" />
              <use href="#giftFX" />
              <use href="#ribBodyGold" />
              <use href="#lidBase" fill="url(#gPurple)" />
              <use href="#lidBase" fill="url(#pDots)" />
              <use href="#lidFX" />
              <use href="#ribLidGold" />
              <use href="#capGL" fill="#8fa9d9" transform="translate(0 4)" />
              <use
                href="#capGL"
                fill="#c4d8f3"
                stroke="#c4d8f3"
                stroke-width="4"
                stroke-linejoin="round"
              />
              <use href="#capGL" fill="url(#snowG)" transform="translate(0 -2)" />
              <use href="#bowShape" fill="url(#gold)" stroke="#9a6414" stroke-width="1.4" />
            </g>
            <ellipse
              cx="1766"
              cy="689"
              rx="43"
              ry="6"
              fill="url(#snowG)"
              stroke="#c4d8f3"
              stroke-width="1.5"
            />
            <g transform="translate(1900 625) scale(.6)">
              <use href="#bodyBase" fill="url(#gOrange)" />
              <use href="#bodyBase" fill="url(#pStarO)" />
              <use href="#giftFX" />
              <use href="#ribBodyGold" />
              <use href="#lidBase" fill="url(#gOrange)" />
              <use href="#lidBase" fill="url(#pStarO)" />
              <use href="#lidFX" />
              <use href="#ribLidGold" />
              <use href="#capGR" fill="#8fa9d9" transform="translate(0 4)" />
              <use
                href="#capGR"
                fill="#c4d8f3"
                stroke="#c4d8f3"
                stroke-width="4"
                stroke-linejoin="round"
              />
              <use href="#capGR" fill="url(#snowG)" transform="translate(0 -2)" />
              <use href="#bowShape" fill="url(#gold)" stroke="#9a6414" stroke-width="1.4" />
            </g>
            <ellipse
              cx="1900"
              cy="696"
              rx="38"
              ry="5.5"
              fill="url(#snowG)"
              stroke="#c4d8f3"
              stroke-width="1.5"
            />
          </g>
          <use href="#cane" transform="translate(132 750) rotate(-6) scale(1.3)" />
          <use href="#cane" transform="translate(1750 742) rotate(6) scale(1.3)" />
          <use href="#cane" transform="translate(1776 746) rotate(8) scale(-1.2 1.2)" />
          <use
            href="#lolly"
            fill="url(#lolRed)"
            transform="translate(430 744) rotate(-8) scale(.9)"
          />
          <use
            href="#lolly"
            fill="url(#lolGreen)"
            transform="translate(470 750) rotate(6) scale(.75)"
          />
          <use
            href="#lolly"
            fill="url(#lolOrange)"
            transform="translate(62 748) rotate(-10) scale(.85)"
          />
          <use
            href="#lolly"
            fill="url(#lolPurple)"
            transform="translate(1525 748) rotate(8) scale(.8)"
          />
          <use href="#driftsFront" fill="#8fa9d9" transform="translate(0 4)" />
          <use
            href="#driftsFront"
            fill="#c4d8f3"
            stroke="#c4d8f3"
            stroke-width="4"
            stroke-linejoin="round"
          />
          <use href="#driftsFront" fill="url(#snowG)" />
          <g fill="none" stroke="#b4c9ea" stroke-width="2.2" stroke-linecap="round" opacity=".85">
            <path d="M172 740 Q186 746 202 740" />
            <path d="M262 730 Q280 738 298 730" />
            <path d="M394 752 Q410 758 428 752" />
            <path d="M826 746 Q842 752 860 746" />
            <path d="M1540 748 Q1560 756 1580 748" />
            <path d="M1650 746 Q1672 754 1690 746" />
            <path d="M30 752 Q46 758 62 752" />
            <path d="M1800 752 Q1818 758 1836 752" />
          </g>
          <g id="mainGarland">
            <g fill="none" stroke-linecap="round" stroke-linejoin="round">
              <path
                d="M561 376 C561 396 613 390 613 410 M528 432 C528 449 581 449 581 466"
                stroke="#0b1430"
                stroke-width="9"
                opacity="0.14"
                transform="translate(2 6)"
              />
              <path
                d="M561 376 C561 396 613 390 613 410 M528 432 C528 449 581 449 581 466"
                stroke="#121212"
                stroke-width="4.6"
              />
              <path
                d="M561 376 C561 396 613 390 613 410 M528 432 C528 449 581 449 581 466"
                stroke="#5a5a5a"
                stroke-width="1.2"
                opacity="0.65"
                transform="translate(0 -1.4)"
              />
            </g>
            <path
              d="M590 481 Q600 530 631 536 Q690 530 738 513 Q765 532 799 531 Q835 545 869 539 Q905 530 932 498 Q1010 490 1085 497 Q1130 512 1172 508 Q1220 506 1260 497 Q1300 488 1323 461"
              fill="none"
              stroke="#0b1430"
              stroke-width="9"
              stroke-linecap="round"
              opacity="0.14"
              transform="translate(2 6)"
            />
            <path
              d="M581 466 Q585 472 590 481 Q600 530 631 536 Q690 530 738 513 Q765 532 799 531 Q835 545 869 539 Q905 530 932 498 Q1010 490 1085 497 Q1130 512 1172 508 Q1220 506 1260 497 Q1300 488 1323 461 Q1328 456 1332 452"
              fill="none"
              stroke="#121212"
              stroke-width="4.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M581 466 Q585 472 590 481 Q600 530 631 536 Q690 530 738 513 Q765 532 799 531 Q835 545 869 539 Q905 530 932 498 Q1010 490 1085 497 Q1130 512 1172 508 Q1220 506 1260 497 Q1300 488 1323 461 Q1328 456 1332 452"
              fill="none"
              stroke="#5a5a5a"
              stroke-width="1.2"
              stroke-linecap="round"
              opacity="0.65"
              transform="translate(0 -1.4)"
            />
            <use href="#bulb" transform="translate(554.5 449) scale(0.82)" />
            <use href="#bulb" transform="translate(590 481) scale(0.82)" />
            <use href="#bulb" transform="translate(631 536) scale(0.82)" />
            <use href="#bulb" transform="translate(738 513) scale(0.82)" />
            <use href="#bulb" transform="translate(799 531) scale(0.82)" />
            <use href="#bulb" transform="translate(869 539) scale(0.82)" />
            <use href="#bulb" transform="translate(932 498) scale(0.82)" />
            <use href="#bulb" transform="translate(1085 497) scale(0.82)" />
            <use href="#bulb" transform="translate(1172 508) scale(0.82)" />
            <use href="#bulb" transform="translate(1260 497) scale(0.82)" />
            <use href="#bulb" transform="translate(1323 461) scale(0.82)" />
          </g>
          <use href="#spark" transform="translate(1272 586) scale(.17)" />
          <use href="#spark" transform="translate(1478 590) scale(.14)" />
        </g>
        <rect x="0" y="480" width="1881" height="356" fill="url(#mistG)" />
        <g id="paneFX" pointer-events="none">
          <rect x="0" y="0" width="1881" height="836" fill="url(#winVig)" />
          <rect x="0" y="0" width="1881" height="46" fill="url(#winTopG)" opacity=".55" />
          <rect x="0" y="0" width="40" height="836" fill="url(#winSideLG)" />
          <rect x="1841" y="0" width="40" height="836" fill="url(#winSideRG)" />
          <rect x="0" y="690" width="1881" height="146" fill="url(#fogG)" />
          <circle cx="0" cy="836" r="230" fill="url(#frost)" />
          <g
            id="frostFerns"
            fill="none"
            stroke="#e2f0ff"
            stroke-width="1.6"
            stroke-linecap="round"
            opacity=".38"
          >
            <use href="#frostFern" transform="translate(0 836) scale(1 -1)" />
            <use href="#frostFern" transform="translate(0 836) scale(1 -1) rotate(-24) scale(.7)" />
          </g>
          <polygon points="0,0 520,0 180,836 0,836" fill="#fff" opacity=".035" />
          <polygon points="640,0 760,0 420,836 300,836" fill="#fff" opacity=".025" />
        </g>
      </g>
      <g id="windowFrame">
        <path
          fill="url(#wood)"
          fill-rule="evenodd"
          stroke="#1d1108"
          stroke-width="3"
          d="M-40 -52 H1921 Q1933 -52 1933 -40 V860 Q1933 872 1921 872 H-40 Q-52 872 -52 860 V-40 Q-52 -52 -40 -52Z M0 0 H1881 V836 H0Z"
        />
        <rect
          x="-50"
          y="-50"
          width="1981"
          height="920"
          rx="11"
          fill="none"
          stroke="#9a6c42"
          stroke-width="2"
          opacity=".6"
        />
        <rect
          x="-26"
          y="-26"
          width="1933"
          height="888"
          fill="none"
          stroke="#1d1108"
          stroke-width="2"
          opacity=".6"
        />
        <rect
          x="-24"
          y="-24"
          width="1929"
          height="884"
          fill="none"
          stroke="#9a6c42"
          stroke-width="1.5"
          opacity=".4"
        />
        <path
          d="M-14 -14 H1895 V850 H-14Z M0 0 H1881 V836 H0Z"
          fill="#2a1a0e"
          fill-rule="evenodd"
        />
        <rect x="0" y="0" width="1881" height="836" fill="none" stroke="#0c0703" stroke-width="3" />
        <g fill="none" stroke="#000" stroke-width="1.5" opacity=".14" stroke-linecap="round">
          <path d="M-40 -40 Q600 -34 1200 -42 T1920 -38" />
          <path d="M-40 -20 Q500 -14 1100 -22 T1920 -18" />
          <path d="M-40 856 Q700 862 1300 854 T1920 858" />
          <path d="M-40 -10 Q-34 300 -42 600 T-38 850" />
          <path d="M-20 -10 Q-14 300 -22 600 T-18 850" />
          <path d="M1900 -10 Q1906 300 1898 600 T1902 850" />
          <path d="M1920 -10 Q1926 300 1918 600 T1922 850" />
        </g>
      </g>
      <g id="sill">
        <rect x="-88" y="858" width="2057" height="20" fill="url(#woodSill)" />
        <rect x="-88" y="878" width="2057" height="28" fill="url(#woodFront)" />
        <rect x="-88" y="858" width="2057" height="2" fill="#c89a6a" opacity=".6" />
        <ellipse cx="940" cy="868" rx="1000" ry="16" fill="url(#warmG)" />
        <ellipse cx="940" cy="892" rx="900" ry="12" fill="url(#warmG)" opacity=".5" />
      </g>
      <g id="wreath">
        <path
          d="M-56 300 L-56 -6 Q-56 -56 -6 -56 L1887 -56 Q1937 -56 1937 -6 L1937 300"
          fill="none"
          stroke="#0b2a19"
          stroke-width="30"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M-56 300 L-56 -6 Q-56 -56 -6 -56 L1887 -56 Q1937 -56 1937 -6 L1937 300"
          fill="none"
          stroke="#17492d"
          stroke-width="20"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <g fill="none" stroke-linejoin="round">
          <path
            d="M-56 300 L-56 -6 Q-56 -56 -6 -56 L1887 -56 Q1937 -56 1937 -6 L1937 300"
            stroke="#2f8a4c"
            stroke-width="13"
            stroke-dasharray="3 6"
            opacity=".55"
          />
          <path
            d="M-56 300 L-56 -6 Q-56 -56 -6 -56 L1887 -56 Q1937 -56 1937 -6 L1937 300"
            stroke="#6cc486"
            stroke-width="5"
            stroke-dasharray="1.5 11"
            opacity=".5"
          />
        </g>
        <g id="garTop" transform="translate(0 -56)">
          <use href="#segA" transform="translate(-6 0) scale(1.0525 1)" />
          <use href="#segB" transform="translate(230.8 0) scale(1.0525 1)" />
          <use href="#segA" transform="translate(704.4 0) scale(-1.0525 1)" />
          <use href="#segB" transform="translate(941.2 0) scale(-1.0525 1)" />
          <use href="#segA" transform="translate(941.2 0) scale(1.0525 1)" />
          <use href="#segB" transform="translate(1414.8 0) scale(-1.0525 1)" />
          <use href="#segA" transform="translate(1651.6 0) scale(-1.0525 1)" />
          <use href="#segB" transform="translate(1651.6 0) scale(1.0525 1)" />
        </g>
        <g id="garSide">
          <use href="#spr" transform="translate(-54 -18) rotate(285)" />
          <use href="#spr" transform="translate(-50 -30) rotate(300)" />
          <use href="#spr" transform="translate(-42 -41) rotate(315)" />
          <use href="#spr" transform="translate(-31 -49) rotate(330)" />
          <use href="#spr" transform="translate(-19 -54) rotate(345)" />
          <use href="#spr" transform="translate(-60 -22) rotate(300)" />
          <use href="#spr" transform="translate(-48 -40) rotate(330)" />
          <use href="#spr" transform="translate(-34 -58) rotate(10)" />
          <use href="#spr" transform="translate(-47 -24) rotate(262)" />
          <use href="#spr" transform="translate(-30 -38) rotate(340)" />
          <use href="#segA" transform="translate(-56 -6) rotate(90) scale(1.0525 1)" />
          <use href="#segT" transform="translate(-56 230.8) rotate(90)" />
          <use href="#berry" transform="translate(-62 72)" />
          <use href="#berry" transform="translate(-50 196)" />
          <use href="#berry" transform="translate(-56 318)" />
          <use href="#berry" transform="translate(-44 -42) rotate(-30)" />
          <use href="#cone" transform="translate(-57 140) rotate(90)" />
          <use href="#cone" transform="translate(-58 262) rotate(80)" />
          <use href="#cone" transform="translate(-26 -60) rotate(15)" />
          <use href="#gl" transform="translate(-62 40)" />
          <use href="#gl" transform="translate(-48 110)" />
          <use href="#gl" transform="translate(-60 180)" />
          <use href="#gl" transform="translate(-50 240)" />
          <use href="#gl" transform="translate(-58 300)" />
          <use href="#gl" transform="translate(-52 -22)" />
          <use href="#gl" transform="translate(-34 -52)" />
        </g>
        <use href="#garSide" transform="translate(1881 0) scale(-1 1)" />
        <use href="#berry" transform="translate(130 -62)" />
        <use href="#berry" transform="translate(330 -48)" />
        <use href="#berry" transform="translate(520 -66)" />
        <use href="#berry" transform="translate(740 -50)" />
        <use href="#berry" transform="translate(1150 -64)" />
        <use href="#berry" transform="translate(1350 -50)" />
        <use href="#berry" transform="translate(1560 -64)" />
        <use href="#berry" transform="translate(1740 -48)" />
        <use href="#cone" transform="translate(250 -54) rotate(80)" />
        <use href="#cone" transform="translate(640 -60) rotate(100)" />
        <use href="#cone" transform="translate(1090 -52) rotate(75)" />
        <use href="#cone" transform="translate(1480 -58) rotate(105)" />
        <use href="#cone" transform="translate(1830 -60) rotate(90)" />
        <use href="#gl" transform="translate(60 -70)" />
        <use href="#gl" transform="translate(150 -44)" />
        <use href="#gl" transform="translate(215 -66)" />
        <use href="#gl" transform="translate(300 -46)" />
        <use href="#gl" transform="translate(372 -68)" />
        <use href="#gl" transform="translate(455 -42)" />
        <use href="#gl" transform="translate(530 -64)" />
        <use href="#gl" transform="translate(610 -46)" />
        <use href="#gl" transform="translate(690 -68)" />
        <use href="#gl" transform="translate(775 -44)" />
        <use href="#gl" transform="translate(850 -66)" />
        <use href="#gl" transform="translate(1030 -66)" />
        <use href="#gl" transform="translate(1075 -44)" />
        <use href="#gl" transform="translate(1150 -68)" />
        <use href="#gl" transform="translate(1230 -44)" />
        <use href="#gl" transform="translate(1310 -66)" />
        <use href="#gl" transform="translate(1390 -46)" />
        <use href="#gl" transform="translate(1470 -68)" />
        <use href="#gl" transform="translate(1550 -44)" />
        <use href="#gl" transform="translate(1630 -66)" />
        <use href="#gl" transform="translate(1710 -46)" />
        <use href="#gl" transform="translate(1790 -68)" />
        <use href="#gl" transform="translate(1850 -44)" />
        <use href="#mistletoe" transform="translate(1052 -50) scale(1.15)" />
        <g id="wTop">
          <g>
            <use href="#wneedle" transform="translate(40 -60) rotate(4) scale(1.1)" />
            <use href="#wneedle" transform="translate(200 -52) rotate(176)" />
            <use href="#wneedle" transform="translate(330 -62) rotate(-3) scale(1.15)" />
            <use href="#wneedle" transform="translate(500 -50) rotate(183) scale(1.05)" />
            <use href="#wneedle" transform="translate(640 -60) rotate(5) scale(1.1)" />
            <use href="#wneedle" transform="translate(780 -50) rotate(178)" />
            <use href="#wneedle" transform="translate(1110 -60) rotate(3) scale(1.05)" />
            <use href="#wneedle" transform="translate(1250 -50) rotate(182) scale(1.1)" />
            <use href="#wneedle" transform="translate(1400 -60) rotate(-4) scale(1.1)" />
            <use href="#wneedle" transform="translate(1560 -50) rotate(177)" />
            <use href="#wneedle" transform="translate(1700 -62) rotate(4) scale(1.15)" />
            <use href="#wneedle" transform="translate(1840 -52) rotate(184) scale(1.05)" />
          </g>
          <g>
            <use href="#wlight" transform="translate(60 -44)" />
            <use href="#wlight" transform="translate(175 -68)" />
            <use href="#wlight" transform="translate(290 -44)" />
            <use href="#wlight" transform="translate(405 -68)" />
            <use href="#wlight" transform="translate(520 -44)" />
            <use href="#wlight" transform="translate(635 -68)" />
            <use href="#wlight" transform="translate(750 -44)" />
            <use href="#wlight" transform="translate(1130 -68)" />
            <use href="#wlight" transform="translate(1245 -44)" />
            <use href="#wlight" transform="translate(1360 -68)" />
            <use href="#wlight" transform="translate(1475 -44)" />
            <use href="#wlight" transform="translate(1590 -68)" />
            <use href="#wlight" transform="translate(1705 -44)" />
            <use href="#wlight" transform="translate(1820 -68)" />
          </g>
          <g>
            <use href="#wholly" transform="translate(150 -58) rotate(15) scale(1.25)" />
            <use href="#wholly" transform="translate(420 -52) rotate(-160) scale(1.2)" />
            <use href="#wholly" transform="translate(640 -56) rotate(10) scale(1.2)" />
            <use href="#wholly" transform="translate(1160 -56) rotate(170) scale(1.2)" />
            <use href="#wholly" transform="translate(1470 -56) rotate(-10) scale(1.2)" />
            <use href="#wholly" transform="translate(1700 -56) rotate(160) scale(1.25)" />
            <use href="#wholly" transform="translate(1870 -52) rotate(-20) scale(1.15)" />
          </g>
          <g>
            <use href="#wbauble" fill="url(#wbRed)" transform="translate(95 -50) scale(1.1)" />
            <use href="#wbauble" fill="url(#wbGold)" transform="translate(265 -52) scale(1.1)" />
            <use href="#wbauble" fill="url(#wbBlue)" transform="translate(570 -50) scale(1.1)" />
            <use href="#wbauble" fill="url(#wbSilver)" transform="translate(715 -52) scale(1.1)" />
            <use href="#wbauble" fill="url(#wbRed)" transform="translate(840 -50) scale(1.1)" />
            <use href="#wbauble" fill="url(#wbGold)" transform="translate(1195 -50) scale(1.1)" />
            <use href="#wbauble" fill="url(#wbRed)" transform="translate(1335 -52) scale(1.1)" />
            <use href="#wbauble" fill="url(#wbBlue)" transform="translate(1625 -50) scale(1.1)" />
            <use href="#wbauble" fill="url(#wbSilver)" transform="translate(1780 -52) scale(1.1)" />
          </g>
          <g>
            <use href="#wsnow" transform="translate(110 -70)" />
            <use href="#wsnow" transform="translate(360 -70) scale(1.2)" />
            <use href="#wsnow" transform="translate(610 -71)" />
            <use href="#wsnow" transform="translate(780 -70) scale(1.1)" />
            <use href="#wsnow" transform="translate(1130 -71)" />
            <use href="#wsnow" transform="translate(1300 -70) scale(1.2)" />
            <use href="#wsnow" transform="translate(1530 -71)" />
            <use href="#wsnow" transform="translate(1760 -70) scale(1.1)" />
          </g>
        </g>
        <g id="wSide">
          <use href="#wneedle" transform="translate(-60 14) rotate(92) scale(1.05)" />
          <use href="#wneedle" transform="translate(-52 170) rotate(268) scale(1.05)" />
          <use href="#wneedle" transform="translate(-60 190) rotate(92) scale(1.1)" />
          <use href="#wneedle" transform="translate(-52 300) rotate(268)" />
          <use href="#wlight" transform="translate(-62 45)" />
          <use href="#wlight" transform="translate(-50 125)" />
          <use href="#wlight" transform="translate(-60 215)" />
          <use href="#wlight" transform="translate(-50 285)" />
          <use href="#wholly" transform="translate(-56 100) rotate(20) scale(1.2)" />
          <use href="#wholly" transform="translate(-56 250) rotate(200) scale(1.1)" />
          <use href="#wbauble" fill="url(#wbRed)" transform="translate(-56 150) scale(1.1)" />
          <use href="#wbauble" fill="url(#wbGold)" transform="translate(-56 275) scale(1.05)" />
          <use href="#wbow" transform="translate(-52 -48) rotate(-15) scale(.5)" />
        </g>
        <use href="#wSide" transform="translate(1881 0) scale(-1 1)" />
        <g transform="translate(940.5 -56) scale(.78)">
          <path
            d="M-8 6 L-42 66 L-24 60 L-18 82 L6 12Z"
            fill="url(#red)"
            stroke="#6e0910"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
          <path
            d="M8 6 L42 68 L24 62 L18 84 L-6 12Z"
            fill="url(#red)"
            stroke="#6e0910"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
          <path
            d="M-30 44 L-22 58 M30 46 L22 60"
            stroke="#7a0a12"
            stroke-width="2"
            opacity=".5"
            stroke-linecap="round"
          />
          <path
            d="M-4 -2 C-30 -48 -86 -46 -80 -16 C-76 6 -30 8 -4 -2Z"
            fill="url(#red)"
            stroke="#6e0910"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
          <path
            d="M4 -2 C30 -48 86 -46 80 -16 C76 6 30 8 4 -2Z"
            fill="url(#red)"
            stroke="#6e0910"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
          <path
            d="M-10 -4 C-30 -26 -58 -30 -70 -18 M10 -4 C30 -26 58 -30 70 -18"
            fill="none"
            stroke="#7a0a12"
            stroke-width="2"
            opacity=".5"
            stroke-linecap="round"
          />
          <path
            d="M-14 -14 Q-38 -32 -60 -28 M14 -14 Q38 -32 60 -28"
            fill="none"
            stroke="#ff9a92"
            stroke-width="2.2"
            opacity=".6"
            stroke-linecap="round"
          />
          <ellipse
            cx="0"
            cy="-1"
            rx="14"
            ry="12"
            fill="url(#red)"
            stroke="#6e0910"
            stroke-width="1.6"
          />
          <path
            d="M-6 -7 Q0 -11 6 -7"
            fill="none"
            stroke="#ffb4ae"
            stroke-width="2"
            opacity=".7"
            stroke-linecap="round"
          />
        </g>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.art {
  contain: layout paint;
}

.tl {
  fill: none;
  stroke-linecap: round;
  vector-effect: non-scaling-stroke;
}
</style>
