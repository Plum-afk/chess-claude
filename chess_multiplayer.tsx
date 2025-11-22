import React, { useState, useEffect } from 'react';
import { Crown, Copy, Check, RefreshCw, Users, Play } from 'lucide-react';

const ChessGame = () => {
  const [gameCode, setGameCode] = useState('');
  const [inputCode, setInputCode] = useState('');
  const [playerColor, setPlayerColor] = useState(null);
  const [gameState, setGameState] = useState(null);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [validMoves, setValidMoves] = useState([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const generateGameCode = () => {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  };

  const initializeBoard = () => {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    
    const pieces = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
    for (let i = 0; i < 8; i++) {
      board[0][i] = { type: pieces[i], color: 'black' };
      board[1][i] = { type: 'p', color: 'black' };
      board[6][i] = { type: 'p', color: 'white' };
      board[7][i] = { type: pieces[i], color: 'white' };
    }
    
    return board;
  };

  const createNewGame = async () => {
    setLoading(true);
    setError('');
    const code = generateGameCode();
    
    const newGame = {
      board: initializeBoard(),
      currentTurn: 'white',
      players: { white: true, black: null },
      status: 'waiting',
      moveHistory: [],
      lastUpdate: Date.now()
    };

    try {
      await window.storage.set(`chess:${code}`, JSON.stringify(newGame), true);
      setGameCode(code);
      setPlayerColor('white');
      setGameState(newGame);
    } catch (err) {
      setError('Failed to create game. Please try again.');
    }
    setLoading(false);
  };

  const joinGame = async () => {
    if (!inputCode.trim()) {
      setError('Please enter a game code');
      return;
    }

    setLoading(true);
    setError('');
    const code = inputCode.trim().toUpperCase();

    try {
      const result = await window.storage.get(`chess:${code}`, true);
      if (!result) {
        setError('Game not found. Please check the code.');
        setLoading(false);
        return;
      }

      const game = JSON.parse(result.value);
      
      if (game.players.black) {
        setError('Game is full. Both players have joined.');
        setLoading(false);
        return;
      }

      game.players.black = true;
      game.status = 'active';
      await window.storage.set(`chess:${code}`, JSON.stringify(game), true);

      setGameCode(code);
      setPlayerColor('black');
      setGameState(game);
    } catch (err) {
      setError('Failed to join game. Please try again.');
    }
    setLoading(false);
  };

  const loadGame = async (code) => {
    try {
      const result = await window.storage.get(`chess:${code}`, true);
      if (result) {
        const game = JSON.parse(result.value);
        setGameState(game);
      }
    } catch (err) {
      console.error('Failed to load game:', err);
    }
  };

  useEffect(() => {
    if (!gameCode) return;

    const interval = setInterval(() => {
      loadGame(gameCode);
    }, 1000);

    return () => clearInterval(interval);
  }, [gameCode]);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(gameCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getPieceName = (type, color) => {
    const pieces = {
      'k': color === 'white' ? '♔' : '♚',
      'q': color === 'white' ? '♕' : '♛',
      'r': color === 'white' ? '♖' : '♜',
      'b': color === 'white' ? '♗' : '♝',
      'n': color === 'white' ? '♘' : '♞',
      'p': color === 'white' ? '♙' : '♟'
    };
    return pieces[type] || '';
  };

  const isValidMove = (board, fromRow, fromCol, toRow, toCol, piece) => {
    if (toRow < 0 || toRow > 7 || toCol < 0 || toCol > 7) return false;
    
    const targetPiece = board[toRow][toCol];
    if (targetPiece && targetPiece.color === piece.color) return false;

    const rowDiff = toRow - fromRow;
    const colDiff = toCol - fromCol;
    const absRowDiff = Math.abs(rowDiff);
    const absColDiff = Math.abs(colDiff);

    switch (piece.type) {
      case 'p':
        const direction = piece.color === 'white' ? -1 : 1;
        const startRow = piece.color === 'white' ? 6 : 1;
        
        if (colDiff === 0) {
          if (rowDiff === direction && !targetPiece) return true;
          if (fromRow === startRow && rowDiff === 2 * direction && !targetPiece && !board[fromRow + direction][fromCol]) return true;
        }
        if (absColDiff === 1 && rowDiff === direction && targetPiece) return true;
        return false;

      case 'r':
        if (rowDiff !== 0 && colDiff !== 0) return false;
        return isPathClear(board, fromRow, fromCol, toRow, toCol);

      case 'n':
        return (absRowDiff === 2 && absColDiff === 1) || (absRowDiff === 1 && absColDiff === 2);

      case 'b':
        if (absRowDiff !== absColDiff) return false;
        return isPathClear(board, fromRow, fromCol, toRow, toCol);

      case 'q':
        if (rowDiff !== 0 && colDiff !== 0 && absRowDiff !== absColDiff) return false;
        return isPathClear(board, fromRow, fromCol, toRow, toCol);

      case 'k':
        return absRowDiff <= 1 && absColDiff <= 1;

      default:
        return false;
    }
  };

  const isPathClear = (board, fromRow, fromCol, toRow, toCol) => {
    const rowStep = toRow > fromRow ? 1 : toRow < fromRow ? -1 : 0;
    const colStep = toCol > fromCol ? 1 : toCol < fromCol ? -1 : 0;
    
    let currentRow = fromRow + rowStep;
    let currentCol = fromCol + colStep;
    
    while (currentRow !== toRow || currentCol !== toCol) {
      if (board[currentRow][currentCol]) return false;
      currentRow += rowStep;
      currentCol += colStep;
    }
    
    return true;
  };

  const getValidMoves = (board, row, col) => {
    const moves = [];
    const piece = board[row][col];
    
    if (!piece) return moves;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (isValidMove(board, row, col, r, c, piece)) {
          const newBoard = board.map(row => [...row]);
          newBoard[r][c] = piece;
          newBoard[row][col] = null;
          
          if (!isKingInCheck(newBoard, piece.color)) {
            moves.push([r, c]);
          }
        }
      }
    }
    
    return moves;
  };

  const findKing = (board, color) => {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.type === 'k' && piece.color === color) {
          return [r, c];
        }
      }
    }
    return null;
  };

  const isKingInCheck = (board, color) => {
    const kingPos = findKing(board, color);
    if (!kingPos) return false;

    const [kingRow, kingCol] = kingPos;
    const opponentColor = color === 'white' ? 'black' : 'white';

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.color === opponentColor) {
          if (isValidMove(board, r, c, kingRow, kingCol, piece)) {
            return true;
          }
        }
      }
    }

    return false;
  };

  const isCheckmate = (board, color) => {
    if (!isKingInCheck(board, color)) return false;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.color === color) {
          const moves = getValidMoves(board, r, c);
          if (moves.length > 0) return false;
        }
      }
    }

    return true;
  };

  const isStalemate = (board, color) => {
    if (isKingInCheck(board, color)) return false;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.color === color) {
          const moves = getValidMoves(board, r, c);
          if (moves.length > 0) return false;
        }
      }
    }

    return true;
  };

  const handleSquareClick = async (row, col) => {
    if (!gameState || gameState.status !== 'active') return;
    if (gameState.currentTurn !== playerColor) return;

    const piece = gameState.board[row][col];

    if (selectedSquare) {
      const [selectedRow, selectedCol] = selectedSquare;
      const isValidMoveSquare = validMoves.some(([r, c]) => r === row && c === col);

      if (isValidMoveSquare) {
        const newBoard = gameState.board.map(row => [...row]);
        const movingPiece = newBoard[selectedRow][selectedCol];
        newBoard[row][col] = movingPiece;
        newBoard[selectedRow][selectedCol] = null;

        const nextTurn = gameState.currentTurn === 'white' ? 'black' : 'white';
        let status = 'active';

        if (isCheckmate(newBoard, nextTurn)) {
          status = `checkmate:${gameState.currentTurn}`;
        } else if (isStalemate(newBoard, nextTurn)) {
          status = 'stalemate';
        }

        const updatedGame = {
          ...gameState,
          board: newBoard,
          currentTurn: nextTurn,
          status: status,
          moveHistory: [...gameState.moveHistory, { from: selectedSquare, to: [row, col], piece: movingPiece }],
          lastUpdate: Date.now()
        };

        try {
          await window.storage.set(`chess:${gameCode}`, JSON.stringify(updatedGame), true);
          setGameState(updatedGame);
        } catch (err) {
          setError('Failed to save move. Please try again.');
        }

        setSelectedSquare(null);
        setValidMoves([]);
      } else if (piece && piece.color === playerColor) {
        setSelectedSquare([row, col]);
        setValidMoves(getValidMoves(gameState.board, row, col));
      } else {
        setSelectedSquare(null);
        setValidMoves([]);
      }
    } else if (piece && piece.color === playerColor) {
      setSelectedSquare([row, col]);
      setValidMoves(getValidMoves(gameState.board, row, col));
    }
  };

  const resetGame = async () => {
    if (!gameCode) return;
    
    const newGame = {
      board: initializeBoard(),
      currentTurn: 'white',
      players: gameState.players,
      status: 'active',
      moveHistory: [],
      lastUpdate: Date.now()
    };

    try {
      await window.storage.set(`chess:${gameCode}`, JSON.stringify(newGame), true);
      setGameState(newGame);
      setSelectedSquare(null);
      setValidMoves([]);
    } catch (err) {
      setError('Failed to reset game. Please try again.');
    }
  };

  const getGameStatus = () => {
    if (!gameState) return '';
    
    if (gameState.status === 'waiting') {
      return 'Waiting for opponent to join...';
    }
    
    if (gameState.status.startsWith('checkmate:')) {
      const winner = gameState.status.split(':')[1];
      return `Checkmate! ${winner.charAt(0).toUpperCase() + winner.slice(1)} wins!`;
    }
    
    if (gameState.status === 'stalemate') {
      return 'Stalemate! Game is a draw.';
    }
    
    if (isKingInCheck(gameState.board, gameState.currentTurn)) {
      return `${gameState.currentTurn.charAt(0).toUpperCase() + gameState.currentTurn.slice(1)} is in check!`;
    }
    
    return `${gameState.currentTurn.charAt(0).toUpperCase() + gameState.currentTurn.slice(1)}'s turn`;
  };

  if (!gameCode) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 max-w-md w-full border border-white/20 shadow-2xl">
          <div className="text-center mb-8">
            <Crown className="w-16 h-16 mx-auto mb-4 text-yellow-400" />
            <h1 className="text-4xl font-bold text-white mb-2">Multiplayer Chess</h1>
            <p className="text-purple-200">Play chess with friends online</p>
          </div>

          <div className="space-y-4">
            <button
              onClick={createNewGame}
              disabled={loading}
              className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold py-4 px-6 rounded-xl transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Play className="w-5 h-5" />
              Create New Game
            </button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/20"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-transparent text-purple-200">or</span>
              </div>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                placeholder="Enter game code"
                className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500"
                maxLength={6}
              />
              <button
                onClick={joinGame}
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-semibold py-3 px-6 rounded-xl transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <Users className="w-5 h-5" />
                Join Game
              </button>
            </div>

            {error && (
              <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-3 text-red-200 text-sm">
                {error}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 mb-4 border border-white/20">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h2 className="text-2xl font-bold text-white mb-1">Game Code: {gameCode}</h2>
              <p className="text-purple-200">You are playing as {playerColor}</p>
            </div>
            
            <div className="flex gap-2">
              <button
                onClick={copyToClipboard}
                className="bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-lg transition-all flex items-center gap-2 border border-white/20"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Code'}
              </button>
              
              {gameState && gameState.status !== 'waiting' && (
                <button
                  onClick={resetGame}
                  className="bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-lg transition-all flex items-center gap-2 border border-white/20"
                >
                  <RefreshCw className="w-4 h-4" />
                  New Game
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 text-center">
            <p className="text-xl font-semibold text-yellow-300">{getGameStatus()}</p>
          </div>
        </div>

        {gameState && (
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
            <div className={`w-full max-w-2xl mx-auto aspect-square ${playerColor === 'black' ? 'rotate-180' : ''}`}>
              <div className="grid grid-cols-8 gap-0 w-full h-full">
                {gameState.board.map((row, rowIndex) =>
                  row.map((piece, colIndex) => {
                    const isLight = (rowIndex + colIndex) % 2 === 0;
                    const isSelected = selectedSquare && selectedSquare[0] === rowIndex && selectedSquare[1] === colIndex;
                    const isValidMoveSquare = validMoves.some(([r, c]) => r === rowIndex && c === colIndex);
                    
                    return (
                      <div
                        key={`${rowIndex}-${colIndex}`}
                        onClick={() => handleSquareClick(rowIndex, colIndex)}
                        className={`
                          relative flex items-center justify-center cursor-pointer transition-all aspect-square
                          ${isLight ? 'bg-amber-100' : 'bg-amber-800'}
                          ${isSelected ? 'ring-4 ring-yellow-400' : ''}
                          ${isValidMoveSquare ? 'ring-4 ring-green-400' : ''}
                          hover:opacity-80
                        `}
                      >
                        {piece && (
                          <span className={`text-5xl ${playerColor === 'black' ? 'rotate-180' : ''}`}>
                            {getPieceName(piece.type, piece.color)}
                          </span>
                        )}
                        {isValidMoveSquare && !piece && (
                          <div className="absolute w-4 h-4 bg-green-500 rounded-full opacity-50"></div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 bg-red-500/20 border border-red-500/50 rounded-lg p-3 text-red-200">
            {error}
          </div>
        )}
      </div>
    </div>
  );
};

export default ChessGame;