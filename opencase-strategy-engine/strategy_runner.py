import importlib.util
import sys
import types
from typing import Any, Dict, Optional

class StrategyRunner:
    @staticmethod
    def load_strategy_from_code(code: str, strategy_name: str = "custom_strategy") -> types.ModuleType:
        """
        Dynamically load a strategy module from code string.
        """
        module_name = f"strategies.{strategy_name}"
        module = types.ModuleType(module_name)
        
        # Execute the code within the module's namespace
        try:
            exec(code, module.__dict__)
        except Exception as e:
            raise ImportError(f"Failed to load strategy code: {str(e)}")
            
        return module

    @staticmethod
    def validate_strategy(module: types.ModuleType) -> bool:
        """
        Check if the strategy module has the required interface.
        Expected:
        - class Strategy
        - method next(self, current_data)
        - method initialize(self)
        """
        if not hasattr(module, 'Strategy'):
            return False
        
        strategy_class = getattr(module, 'Strategy')
        if not hasattr(strategy_class, 'next') or not hasattr(strategy_class, 'initialize'):
            return False
            
        return True
