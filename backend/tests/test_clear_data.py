"""Start-over behaviour: what gets deleted, and that it's always scoped to the user."""

from dataclasses import dataclass, field
from typing import Any

from backend import repository
from backend.db import UserContext


@dataclass
class _Result:
    data: list[dict[str, Any]]


@dataclass
class _Query:
    table: str
    log: list[tuple[str, str, Any]]
    rows: int
    filters: list[tuple[str, Any]] = field(default_factory=list)

    def delete(self) -> "_Query":
        return self

    def eq(self, column: str, value: Any) -> "_Query":
        self.filters.append((column, value))
        return self

    def execute(self) -> _Result:
        for column, value in self.filters:
            self.log.append((self.table, column, value))
        return _Result([{"id": str(i)} for i in range(self.rows)])


@dataclass
class _FakeDB:
    log: list[tuple[str, str, Any]] = field(default_factory=list)

    def table(self, name: str) -> _Query:
        return _Query(name, self.log, rows=3 if name == "transactions" else 0)


def _ctx(db: _FakeDB) -> UserContext:
    return UserContext(id="user-1", db=db)  # type: ignore[arg-type]


def test_clear_keeps_corrections_and_budgets_by_default() -> None:
    db = _FakeDB()
    removed = repository.clear_data(_ctx(db), include_learning=False)
    assert removed == 3
    assert db.log == [("transactions", "user_id", "user-1")]


def test_clear_everything_scopes_each_table_to_the_user() -> None:
    db = _FakeDB()
    repository.clear_data(_ctx(db), include_learning=True)
    assert db.log == [
        ("transactions", "user_id", "user-1"),
        ("corrections", "user_id", "user-1"),
        ("budgets", "user_id", "user-1"),
    ]
