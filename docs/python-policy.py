"""Restrict direct access to sys in code entered in the Python editor.

This is a convenience guard, not a secure CPython sandbox. Python introspection
and third-party modules may expose indirect paths around it.
"""
import ast as _ast
import builtins as _builtins
import sys as _real_sys
import types as _types

_reason = 'В библиотеке sys разрешена только функция setrecursionlimit.'
_blocked_modules = {'builtins', 'importlib', '_frozen_importlib', '_frozen_importlib_external'}

class _LimitedSys(_types.ModuleType):
    def __init__(self):
        super().__init__('sys')

    def __getattribute__(self, name):
        if name == 'setrecursionlimit':
            return _real_sys.setrecursionlimit
        raise PermissionError(_reason)

    def __setattr__(self, name, value):
        raise PermissionError(_reason)

_limited_sys = _LimitedSys()

def _limited_import(name, globals=None, locals=None, fromlist=(), level=0):
    fromlist = fromlist or ()
    top = name.split('.')[0]
    if top == 'sys':
        if name != 'sys' or any(n != 'setrecursionlimit' for n in fromlist):
            raise PermissionError(_reason)
        return _limited_sys
    if top in _blocked_modules:
        raise PermissionError('Динамический доступ к модулям недоступен в редакторе.')
    if 'sys' in fromlist:
        raise PermissionError(_reason)
    return _builtins.__import__(name, globals, locals, fromlist, level)

def _limited_getattr(obj, name, *default):
    if isinstance(name, str) and name.startswith('__') and name.endswith('__'):
        raise PermissionError('Служебные атрибуты недоступны в редакторе.')
    value = _builtins.getattr(obj, name, *default)
    return _limited_sys if value is _real_sys else value

def _limited_vars(*args):
    if not args:
        raise PermissionError('Использование vars() в редакторе ограничено.')
    value = _builtins.vars(*args)
    return {k: (_limited_sys if v is _real_sys else v) for k, v in value.items()}

def _blocked_dynamic(*args, **kwargs):
    raise PermissionError('Динамическое выполнение кода недоступно в редакторе.')

def _restricted_globals(source):
    tree = _ast.parse(source, mode='exec')
    for node in _ast.walk(tree):
        if isinstance(node, _ast.Attribute):
            if node.attr == 'sys':
                raise PermissionError(_reason)
            if node.attr.startswith('__') and node.attr.endswith('__'):
                raise PermissionError('Служебные атрибуты недоступны в редакторе.')
        if isinstance(node, _ast.ImportFrom) and node.module == 'sys':
            if any(alias.name != 'setrecursionlimit' for alias in node.names):
                raise PermissionError(_reason)
    allowed = dict(_builtins.__dict__)
    allowed.update({'__import__': _limited_import, 'getattr': _limited_getattr,
                    'vars': _limited_vars, 'eval': _blocked_dynamic,
                    'exec': _blocked_dynamic, 'compile': _blocked_dynamic})
    return {'__name__': '__main__', '__builtins__': allowed}

